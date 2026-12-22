// Registers Open-HowMuch Agentic Storefront's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App.page, the page object script.js exports, so the
// assistant and the page's own buttons share one set of rules. This module imports
// script.js by the same URL index.html loads it from, so both use the same page state.
import { App } from "./script.js";
import {
  PROVINCES,
  INDUSTRIES,
  SORTS,
  MAX_COMPARE,
  RESULT_LIMIT_MAX,
  MAX_PRICE_LIMIT,
  STORE_ID_MAX,
} from "./data/store-core.js";

/**
 * Describes the storefront's operations as actions the agents can call.
 *
 * Reads run at once and change nothing. The one write (set_compare_list) changes the
 * visitor's compare list, which the visitor can undo on the page. This site has no
 * irreversible action: it never takes orders, payments or bookings.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.stateAction());
    actions.register(SiteActions.searchAction());
    actions.register(SiteActions.getStoreAction());
    actions.register(SiteActions.compareAction());
    actions.register(SiteActions.summarizeAction());
    actions.register(SiteActions.setCompareListAction());
  }

  /**
   * The read action that returns the dataset facts, coverage, page facts and compare list.
   *
   * :return: The action definition.
   */
  static stateAction() {
    return {
      name: "get_storefront_state",
      description: "Read this site's dataset facts (11,207 stores, snapshot date, source), coverage (every province and industry name with store counts), the page's own facts and links, the search shown on the page, and the visitor's compare list with its version. Call it before answering about the dataset, the compare list or what this site can do, and again in each turn that needs it: the visitor can also change the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.state,
    };
  }

  /**
   * Return a fresh copy of the page state.
   *
   * :return: The page state as plain JSON data.
   */
  static state() {
    return App.page.getState();
  }

  /**
   * The read action that searches the public store snapshot.
   *
   * :return: The action definition.
   */
  static searchAction() {
    return {
      name: "search_stores",
      description: "Search the public good-price store snapshot and return matching stores with id, name, industry, address, phone and menu prices in won. All filters are optional and combine as AND. Changes nothing on the page. Use website_get_store for one store's full record, website_compare_stores for 2-4 stores, and website_summarize_prices for price statistics.",
      effect: "read",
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
            enum: [...PROVINCES],
            description: "시·도 name exactly, e.g. 경기도.",
          },
          district: {
            type: "string",
            maxLength: 30,
            description: "시군구 name exactly, e.g. 평택시 or 강남구.",
          },
          industry: {
            type: "string",
            enum: [...INDUSTRIES],
            description: "업종 name exactly, e.g. 한식.",
          },
          maxPrice: {
            type: "integer",
            minimum: 0,
            maximum: MAX_PRICE_LIMIT,
            description: "Keep stores with at least one menu priced at or below this many won, e.g. 8000.",
          },
          sort: {
            type: "string",
            enum: [...SORTS],
            description: "price_asc (default), price_desc or name.",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: RESULT_LIMIT_MAX,
            description: "How many stores to return, 1 to 30 (default 20).",
          },
        },
      },
      execute: SiteActions.search,
    };
  }

  /**
   * Search through the page's own search function, changing nothing.
   *
   * :param args: The validated search arguments.
   * :return: {ok: true, filters, totalCount, returned, stores} or a refusal.
   */
  static search(args) {
    return App.page.search(args);
  }

  /**
   * The read action that returns one store's record.
   *
   * :return: The action definition.
   */
  static getStoreAction() {
    return {
      name: "get_store",
      description: "Read one store's full public record: name, industry, phone, address, menus with prices in won, coordinates and how many stores share its district and industry. Call it when the visitor asks about one store or gives its id. Returns ok false when no store has that id. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["storeId"],
        properties: {
          storeId: {
            type: "integer",
            minimum: 1,
            maximum: STORE_ID_MAX,
            description: "Store id from website_search_stores.",
          },
        },
      },
      execute: SiteActions.getStore,
    };
  }

  /**
   * Read one store through the page's own function.
   *
   * :param args: The validated arguments with storeId.
   * :return: {ok: true, store} or a refusal.
   */
  static getStore(args) {
    return App.page.getStore(args.storeId);
  }

  /**
   * The read action that compares two to four stores.
   *
   * :return: The action definition.
   */
  static compareAction() {
    return {
      name: "compare_stores",
      description: "Compare 2 to 4 stores by id. Returns each store's menus and prices, sharedMenus (a menu name offered by two or more of the stores, with each store's price) and the cheapest single offer among them. Call it when the visitor asks to compare stores. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["storeIds"],
        properties: {
          storeIds: {
            type: "array",
            minItems: 2,
            maxItems: MAX_COMPARE,
            items: { type: "integer", minimum: 1, maximum: STORE_ID_MAX },
            description: "Two to four different store ids from website_search_stores.",
          },
        },
      },
      execute: SiteActions.compare,
    };
  }

  /**
   * Compare stores through the page's own function.
   *
   * :param args: The validated arguments with storeIds.
   * :return: {ok: true, stores, sharedMenus, cheapestOffer} or a refusal.
   */
  static compare(args) {
    return App.page.compareStores(args.storeIds);
  }

  /**
   * The read action that summarizes menu prices.
   *
   * :return: The action definition.
   */
  static summarizeAction() {
    return {
      name: "summarize_prices",
      description: "Summarize menu prices in the snapshot for a province, district, industry and/or menu keyword (menu matches any menu name containing that text). Returns offerCount, storeCount, min, max, median and average price in won, the five cheapest offers and the most common matching menus. Use it for price-level questions like what a menu usually costs in an area. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          province: {
            type: "string",
            enum: [...PROVINCES],
            description: "시·도 name exactly, e.g. 전라남도.",
          },
          district: {
            type: "string",
            maxLength: 30,
            description: "시군구 name exactly, e.g. 평택시.",
          },
          industry: {
            type: "string",
            enum: [...INDUSTRIES],
            description: "업종 name exactly, e.g. 한식 or 미용업.",
          },
          menu: {
            type: "string",
            maxLength: 40,
            description: "Words to find in menu names, e.g. 칼국수 or 남자커트.",
          },
        },
      },
      execute: SiteActions.summarize,
    };
  }

  /**
   * Summarize through the page's own function.
   *
   * :param args: The validated filter arguments.
   * :return: {ok: true, offerCount, ...} or a refusal.
   */
  static summarize(args) {
    return App.page.summarizePrices(args);
  }

  /**
   * The write action that replaces the compare list shown on the page.
   *
   * :return: The action definition.
   */
  static setCompareListAction() {
    return {
      name: "set_compare_list",
      description: "Call it only when the visitor asks to add, replace or clear the compare list shown on this page. Replaces the whole list with the given store ids (0 to 4 different ids from website_search_stores or website_get_store; an empty list clears it). The visitor can undo it on the page. Returns the updated compare list with its new version, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["storeIds"],
        properties: {
          storeIds: {
            type: "array",
            minItems: 0,
            maxItems: MAX_COMPARE,
            items: { type: "integer", minimum: 1, maximum: STORE_ID_MAX },
            description: "Store ids to keep in the compare list, in order; an empty list clears it.",
          },
        },
      },
      execute: SiteActions.setCompareList,
    };
  }

  /**
   * Replace the compare list through the page's own operation.
   *
   * :param args: The validated arguments with storeIds.
   * :return: The updated compare list with its new version, or a refusal.
   */
  static setCompareList(args) {
    return App.page.setCompareList(args.storeIds);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
