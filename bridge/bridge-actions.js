// The read actions this site shares with other agent sites, through its action bridge.
// bridge/agent-manifest.json loads this module in the bridge frame, which has no storefront
// page. Each action has the same name and input as the page's own action (site-actions.js),
// so the network's instructions fit both.
//
// Every read returns only public snapshot data (or the public page's own facts): there is
// no visitor state here at all. That is why each read is shared with every origin ("*").
// The visitor's compare list is page state and is never shared through the bridge.
import * as Core from "../data/store-core.js";
// Parsing the page needs the runtime's Trusted Types policy where the site turns them on.
import { trustedHtml } from "../runtime/trusted-types.js";

/**
 * Shares this site's public reads with the agent sites that call its network.
 */
class BridgeActions {
  /**
   * Every site on the web. These reads return only what the public page already shows
   * (the public 공공데이터 snapshot and the page's own note text), never visitor state.
   */
  static EVERY_SITE = ["*"];

  /**
   * The site's page, next to this folder.
   */
  static PAGE = new URL("../index.html", import.meta.url).href;

  /**
   * Register the shared reads with the bridge's registry.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.stateAction());
    actions.register(BridgeActions.searchAction());
    actions.register(BridgeActions.getStoreAction());
    actions.register(BridgeActions.compareAction());
    actions.register(BridgeActions.summarizeAction());
  }

  /**
   * Describe the shared read of dataset facts, coverage and page facts.
   *
   * :return: The action definition.
   */
  static stateAction() {
    return {
      name: "get_storefront_state",
      description: "Read this site's dataset facts (11,207 stores, snapshot date, source), coverage (every province and industry name with store counts) and the page's public facts. Called from another agent site there is no visitor page here, so the page's search and compare list are absent. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  /**
   * Read the snapshot facts and the page's public facts.
   *
   * :return: A promise of the coverage and page facts.
   */
  static async readState() {
    const page = await BridgeActions.readPage(BridgeActions.PAGE);
    return {
      coverage: Core.coverage(),
      pageFacts: Core.factsIn(page),
      note: "Called through the action bridge: this frame has no visitor page, so search and compareList are absent.",
    };
  }

  /**
   * Describe the shared search read.
   *
   * :return: The action definition.
   */
  static searchAction() {
    return {
      name: "search_stores",
      description: "Search the public good-price store snapshot and return matching stores with id, name, industry, address, phone and menu prices in won. All filters are optional and combine as AND. Changes nothing on the page. Use website_get_store for one store's full record, website_compare_stores for 2-4 stores, and website_summarize_prices for price statistics.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          query: {
            type: "string",
            maxLength: 60,
            description: "Words that must all appear in the store name, menu names, industry or address, e.g. 안중읍 or 칼국수.",
          },
          province: {
            type: "string",
            enum: [...Core.PROVINCES],
            description: "시·도 name exactly, e.g. 경기도.",
          },
          district: {
            type: "string",
            maxLength: 30,
            description: "시군구 name exactly, e.g. 평택시 or 강남구.",
          },
          industry: {
            type: "string",
            enum: [...Core.INDUSTRIES],
            description: "업종 name exactly, e.g. 한식.",
          },
          maxPrice: {
            type: "integer",
            minimum: 0,
            maximum: Core.MAX_PRICE_LIMIT,
            description: "Keep stores with at least one menu priced at or below this many won, e.g. 8000.",
          },
          sort: {
            type: "string",
            enum: [...Core.SORTS],
            description: "price_asc (default), price_desc or name.",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: Core.RESULT_LIMIT_MAX,
            description: "How many stores to return, 1 to 30 (default 20).",
          },
        },
      },
      execute: (args) => Core.searchStores(args),
    };
  }

  /**
   * Describe the shared read of one store's record.
   *
   * :return: The action definition.
   */
  static getStoreAction() {
    return {
      name: "get_store",
      description: "Read one store's full public record: name, industry, phone, address, menus with prices in won, coordinates and how many stores share its district and industry. Call it when the visitor asks about one store or gives its id. Returns ok false when no store has that id. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["storeId"],
        properties: {
          storeId: {
            type: "integer",
            minimum: 1,
            maximum: Core.STORE_ID_MAX,
            description: "Store id from website_search_stores.",
          },
        },
      },
      execute: (args) => Core.getStore(args.storeId),
    };
  }

  /**
   * Describe the shared comparison read.
   *
   * :return: The action definition.
   */
  static compareAction() {
    return {
      name: "compare_stores",
      description: "Compare 2 to 4 stores by id. Returns each store's menus and prices, sharedMenus (a menu name offered by two or more of the stores, with each store's price) and the cheapest single offer among them. Call it when the visitor asks to compare stores. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["storeIds"],
        properties: {
          storeIds: {
            type: "array",
            minItems: 2,
            maxItems: Core.MAX_COMPARE,
            items: { type: "integer", minimum: 1, maximum: Core.STORE_ID_MAX },
            description: "Two to four different store ids from website_search_stores.",
          },
        },
      },
      execute: (args) => Core.compareStoresByIds(args.storeIds),
    };
  }

  /**
   * Describe the shared price-statistics read.
   *
   * :return: The action definition.
   */
  static summarizeAction() {
    return {
      name: "summarize_prices",
      description: "Summarize menu prices in the snapshot for a province, district, industry and/or menu keyword (menu matches any menu name containing that text). Returns offerCount, storeCount, min, max, median and average price in won, the five cheapest offers and the most common matching menus. Use it for price-level questions like what a menu usually costs in an area. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          province: {
            type: "string",
            enum: [...Core.PROVINCES],
            description: "시·도 name exactly, e.g. 전라남도.",
          },
          district: {
            type: "string",
            maxLength: 30,
            description: "시군구 name exactly, e.g. 평택시.",
          },
          industry: {
            type: "string",
            enum: [...Core.INDUSTRIES],
            description: "업종 name exactly, e.g. 한식 or 미용업.",
          },
          menu: {
            type: "string",
            maxLength: 40,
            description: "Words to find in menu names, e.g. 칼국수 or 남자커트.",
          },
        },
      },
      execute: (args) => Core.summarizePrices(args),
    };
  }

  /**
   * Fetch the site's page and parse it, so its public facts can be read as on the page.
   *
   * :param url: The page's address.
   * :return: A promise of the parsed document, with links resolved against the page.
   * :raises Error: When there is no DOMParser, or the page cannot be read.
   */
  static async readPage(url) {
    // Check first: Node has fetch but no DOMParser, so a test never sends a real request.
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    // A parsed page resolves links against this frame's address. A base element makes
    // them resolve against the page's own address, as they do on the page.
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
