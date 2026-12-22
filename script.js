// Open-HowMuch Agentic Storefront's page: public snapshot search, result cards and the
// compare list. The page's own buttons and forms, and the assistant (site-actions.js and
// site.js), call the same methods on App.page, so both follow one set of rules.
//
// One instance, App.page, exists per page. Its operations check their whole input first,
// refuse by returning {ok: false, reason, field} and change nothing then. Focus moves
// stay in the page's own handlers, so the assistant never moves focus.
import { DATASET } from "./data/stores.js";
import * as Core from "./data/store-core.js";

/**
 * Runs the Open-HowMuch Agentic Storefront page and keeps its state in page memory.
 */
export class App {
  /**
   * Facts that only the page's HTML holds, by topic, with the id of the element that
   * holds each one. The assistant reads them through website_get_storefront_state.
   */
  static FACTS = Core.PAGE_FACTS;

  /**
   * How many results the page's own list shows at once.
   */
  static PAGE_LIMIT = 12;

  /**
   * The page object that the page, site-actions.js and site.js share. Set once below.
   */
  static page = null;

  /**
   * Find the page's elements and start with an empty compare list.
   */
  constructor() {
    // Store ids in the compare list, in the order they were added.
    this.compareIds = [];
    // Goes up on every compare list change, so the state always names its version.
    this.version = 0;
    // The last search shown on the page: {ok, filters, totalCount, returned, stores}.
    this.lastSearch = null;
    this.form = document.querySelector("#search-form");
    this.queryField = document.querySelector("#search-query");
    this.provinceField = document.querySelector("#search-province");
    this.districtField = document.querySelector("#search-district");
    this.industryField = document.querySelector("#search-industry");
    this.maxPriceField = document.querySelector("#search-maxprice");
    this.sortField = document.querySelector("#search-sort");
    this.resetButton = document.querySelector("#search-reset");
    this.status = document.querySelector("#results-status");
    this.resultsCount = document.querySelector("#results-count");
    this.resultsList = document.querySelector("#results-list");
    this.compareCount = document.querySelector("#compare-count");
    this.compareList = document.querySelector("#compare-list");
    this.compareEmpty = document.querySelector("#compare-empty");
    this.compareClear = document.querySelector("#compare-clear");
    this.compareStatus = document.querySelector("#compare-status");
    this.statTotal = document.querySelector("#stat-total");
    this.statProvinces = document.querySelector("#stat-provinces");
    this.statIndustries = document.querySelector("#stat-industries");
    this.statUpdated = document.querySelector("#stat-updated");
  }

  /**
   * Fill the selects and dataset numbers, wire the page's handlers and show the first list.
   */
  start() {
    for (const entry of Core.provinceCounts()) {
      this.appendOption(this.provinceField, entry.name, `${entry.name} (${Core.formatCount(entry.storeCount)})`);
    }
    for (const entry of Core.industryCounts()) {
      this.appendOption(this.industryField, entry.name, `${entry.name} (${Core.formatCount(entry.storeCount)})`);
    }
    this.statTotal.textContent = Core.formatCount(DATASET.totalStores);
    this.statProvinces.textContent = Core.formatCount(DATASET.provinceCount);
    this.statIndustries.textContent = Core.formatCount(DATASET.industryCount);
    this.statUpdated.textContent = DATASET.snapshotDate;
    this.form.addEventListener("submit", this.onSubmit.bind(this));
    this.resetButton.addEventListener("click", this.onReset.bind(this));
    this.compareClear.addEventListener("click", this.onClearCompare.bind(this));
    this.showSearch({ sort: "name", limit: App.PAGE_LIMIT });
    this.renderCompare();
  }

  /**
   * Add one option to a select element.
   *
   * :param select: The select element.
   * :param value: The option's value.
   * :param label: The option's visible text.
   */
  appendOption(select, value, label) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    select.append(option);
  }

  /**
   * Collapse whitespace in text read from the page, as the assistant sees it.
   *
   * :param text: The text.
   * :return: The text on one line.
   */
  static plain(text) {
    return Core.plain(text);
  }

  /**
   * Read the page-only facts from a document of the page: the page itself, or the copy
   * the action bridge fetches (bridge/bridge-actions.js).
   *
   * :param doc: The page's document.
   * :return: The facts by topic, each with its text and links.
   */
  static factsIn(doc) {
    return Core.factsIn(doc, App.FACTS);
  }

  /**
   * Read the page's facts from the page itself.
   *
   * :return: The facts by topic.
   */
  pageFacts() {
    return App.factsIn(document);
  }

  /**
   * Read the page's data and state for the assistant.
   *
   * :return: The state as plain JSON, with copies rather than live objects.
   */
  getState() {
    return {
      coverage: Core.coverage(),
      pageFacts: this.pageFacts(),
      search: this.lastSearch === null ? null : this.lastSearchState(),
      compareList: this.compareState(),
    };
  }

  /**
   * Describe the search currently shown on the page, without its full store cards.
   *
   * :return: The filters, counts and shown stores, or null.
   */
  lastSearchState() {
    return {
      filters: { ...this.lastSearch.filters },
      totalCount: this.lastSearch.totalCount,
      returned: this.lastSearch.returned,
      shown: this.lastSearch.stores.map((store) => ({
        id: store.id,
        name: store.name,
        district: store.district,
        industry: store.industry,
        minPriceText: store.minPriceText,
      })),
    };
  }

  /**
   * Describe the compare list: its version, each store and its menus.
   *
   * :return: The compare list as plain JSON.
   */
  compareState() {
    const items = [];
    for (const id of this.compareIds) {
      const store = Core.findStore(id);
      if (store) {
        items.push(Core.toCard(store));
      }
    }
    return {
      version: this.version,
      maxItems: Core.MAX_COMPARE,
      count: items.length,
      items: items,
    };
  }

  /**
   * Search the public snapshot without changing the page. This is the read the
   * assistant's website_search_stores action calls.
   *
   * :param args: Search arguments: query, province, district, industry, maxPrice, sort, limit.
   * :return: {ok: true, filters, totalCount, returned, stores} or a refusal.
   */
  search(args) {
    return Core.searchStores(args);
  }

  /**
   * Read one store by id without changing the page.
   *
   * :param storeId: The store id.
   * :return: {ok: true, store} or a refusal.
   */
  getStore(storeId) {
    return Core.getStore(storeId);
  }

  /**
   * Compare two to four stores without changing the page.
   *
   * :param storeIds: The store ids.
   * :return: {ok: true, stores, sharedMenus, cheapestOffer} or a refusal.
   */
  compareStores(storeIds) {
    return Core.compareStoresByIds(storeIds);
  }

  /**
   * Summarize menu prices without changing the page.
   *
   * :param args: Filters: province, district, industry, menu.
   * :return: {ok: true, offerCount, ...} or a refusal.
   */
  summarizePrices(args) {
    return Core.summarizePrices(args);
  }

  /**
   * Replace the whole compare list. Every id is checked before anything changes.
   *
   * :param storeIds: The store ids to keep, in order (0 to 4 unique ids).
   * :return: The updated compare list with its new version, or a refusal.
   */
  setCompareList(storeIds) {
    if (!Array.isArray(storeIds)) {
      return { ok: false, reason: "비교할 매장 id 목록(배열)을 주세요.", field: "storeIds" };
    }
    if (storeIds.length > Core.MAX_COMPARE) {
      return { ok: false, reason: `비교 목록은 최대 ${Core.MAX_COMPARE}곳까지 담을 수 있습니다.`, field: "storeIds" };
    }
    const seen = new Set();
    for (const storeId of storeIds) {
      if (Core.findStore(storeId) === null) {
        return { ok: false, reason: `매장 id ${storeId}를 찾을 수 없습니다.`, field: "storeIds" };
      }
      if (seen.has(storeId)) {
        return { ok: false, reason: `매장 id ${storeId}가 중복되었습니다.`, field: "storeIds" };
      }
      seen.add(storeId);
    }
    this.compareIds = [...storeIds];
    this.version += 1;
    this.compareStatus.textContent = "";
    this.renderCompare();
    this.renderResults();
    return { ok: true, version: this.version, compareList: this.compareState() };
  }

  /**
   * Add one store to the compare list.
   *
   * :param storeId: The store id.
   * :return: The updated compare list, or a refusal.
   */
  addToCompare(storeId) {
    if (Core.findStore(storeId) === null) {
      return { ok: false, reason: `매장 id ${storeId}를 찾을 수 없습니다.`, field: "storeId" };
    }
    if (this.compareIds.includes(storeId)) {
      return { ok: false, reason: "이미 비교 목록에 있는 매장입니다.", field: "storeId" };
    }
    if (this.compareIds.length >= Core.MAX_COMPARE) {
      return { ok: false, reason: `비교 목록은 최대 ${Core.MAX_COMPARE}곳까지 담을 수 있습니다.`, field: "storeId" };
    }
    return this.setCompareList([...this.compareIds, storeId]);
  }

  /**
   * Remove one store from the compare list.
   *
   * :param storeId: The store id.
   * :return: The updated compare list, or a refusal.
   */
  removeFromCompare(storeId) {
    if (!this.compareIds.includes(storeId)) {
      return { ok: false, reason: "비교 목록에 없는 매장입니다.", field: "storeId" };
    }
    return this.setCompareList(this.compareIds.filter((id) => id !== storeId));
  }

  /**
   * Empty the compare list.
   *
   * :return: The compare list, unchanged when it was already empty.
   */
  clearCompare() {
    if (this.compareIds.length === 0) {
      return { ok: true, version: this.version, compareList: this.compareState() };
    }
    return this.setCompareList([]);
  }

  /**
   * Run a search from the form's fields and show it on the page. A refusal leaves the
   * page's list as it was and shows the reason.
   *
   * :param args: The search arguments.
   * :return: The search result, or the refusal.
   */
  showSearch(args) {
    const result = this.search(args);
    if (!result.ok) {
      this.status.textContent = result.reason;
      return result;
    }
    this.lastSearch = result;
    this.renderResults();
    return result;
  }

  /**
   * Read the page form's fields into search arguments.
   *
   * :return: {ok: true, args} or a refusal.
   */
  readForm() {
    const maxRaw = String(this.maxPriceField.value || "").trim();
    const args = {
      query: this.queryField.value,
      province: this.provinceField.value,
      district: this.districtField.value,
      industry: this.industryField.value,
      sort: this.sortField.value || "name",
      limit: App.PAGE_LIMIT,
    };
    if (maxRaw !== "") {
      const maxPrice = Number(maxRaw);
      if (!Number.isFinite(maxPrice)) {
        return { ok: false, reason: "최대 가격은 숫자로 입력해 주세요.", field: "maxPrice" };
      }
      args.maxPrice = maxPrice;
    }
    return { ok: true, args: args };
  }

  /**
   * Handle the search form's submit event.
   *
   * :param event: The submit event.
   */
  onSubmit(event) {
    event.preventDefault();
    const read = this.readForm();
    if (!read.ok) {
      this.status.textContent = read.reason;
      return;
    }
    const result = this.showSearch(read.args);
    if (result.ok) {
      this.resultsCount.focus?.();
    }
  }

  /**
   * Clear the search form and show the full list again.
   */
  onReset() {
    this.queryField.value = "";
    this.provinceField.value = "";
    this.districtField.value = "";
    this.industryField.value = "";
    this.maxPriceField.value = "";
    this.sortField.value = "name";
    this.showSearch({ sort: "name", limit: App.PAGE_LIMIT });
    this.queryField.focus?.();
  }

  /**
   * Handle a card's compare button: add the store, or remove it when it is already in
   * the list.
   *
   * :param storeId: The store id.
   */
  onToggleCompare(storeId) {
    const result = this.compareIds.includes(storeId)
      ? this.removeFromCompare(storeId)
      : this.addToCompare(storeId);
    if (!result.ok) {
      this.compareStatus.textContent = result.reason;
    }
  }

  /**
   * Handle a compare list item's remove button.
   *
   * :param storeId: The store id.
   */
  onRemoveCompare(storeId) {
    const result = this.removeFromCompare(storeId);
    if (!result.ok) {
      this.compareStatus.textContent = result.reason;
    }
  }

  /**
   * Handle the compare list's clear button.
   */
  onClearCompare() {
    const result = this.clearCompare();
    if (!result.ok) {
      this.compareStatus.textContent = result.reason;
      return;
    }
    this.compareStatus.textContent = "비교 목록을 비웠습니다.";
  }

  /**
   * Name a sort order as the page shows it.
   *
   * :param sort: The sort key.
   * :return: The Korean label.
   */
  static sortLabel(sort) {
    if (sort === "price_desc") {
      return "최저가 높은 순";
    }
    if (sort === "name") {
      return "이름순";
    }
    return "최저가 낮은 순";
  }

  /**
   * Draw the search result list and its count line.
   */
  renderResults() {
    this.resultsList.replaceChildren();
    if (this.lastSearch === null) {
      return;
    }
    const { filters, totalCount, returned, stores } = this.lastSearch;
    const parts = [`전체 ${Core.formatCount(totalCount)}곳 중 ${Core.formatCount(returned)}곳 표시`, `정렬: ${App.sortLabel(filters.sort)}`];
    if (filters.query) {
      parts.push(`검색어: ${filters.query}`);
    }
    if (filters.province) {
      parts.push(`시·도: ${filters.province}`);
    }
    if (filters.district) {
      parts.push(`시군구: ${filters.district}`);
    }
    if (filters.industry) {
      parts.push(`업종: ${filters.industry}`);
    }
    if (filters.maxPrice !== null) {
      parts.push(`최대 ${filters.maxPriceText}`);
    }
    this.resultsCount.textContent = parts.join(" · ");
    this.status.textContent = totalCount === 0
      ? "조건에 맞는 매장이 없습니다. 검색어나 필터를 넓혀 보세요."
      : "";
    for (const store of stores) {
      this.resultsList.append(this.buildCard(store));
    }
  }

  /**
   * Build one search result card.
   *
   * :param store: The store card from the search result.
   * :return: The list item element.
   */
  buildCard(store) {
    const item = document.createElement("li");
    item.setAttribute("class", "store-card");
    item.setAttribute("data-store-id", String(store.id));

    const head = document.createElement("div");
    head.setAttribute("class", "card-head");
    const name = document.createElement("h3");
    name.textContent = store.name;
    const badge = document.createElement("span");
    badge.setAttribute("class", "badge");
    badge.textContent = `${store.industry} · ${store.province} ${store.district}`;
    head.append(name, badge);

    const address = document.createElement("p");
    address.setAttribute("class", "store-address");
    address.textContent = store.address;

    const phone = document.createElement("p");
    phone.setAttribute("class", "store-phone");
    if (store.phone) {
      const link = document.createElement("a");
      link.href = `tel:${store.phone.replace(/[^0-9+]/g, "")}`;
      link.textContent = store.phone;
      phone.append(link);
    } else {
      phone.textContent = "전화번호 미등록";
    }

    const menus = document.createElement("ul");
    menus.setAttribute("class", "menu-list");
    for (const menu of store.menus) {
      const line = document.createElement("li");
      const menuName = document.createElement("span");
      menuName.textContent = menu.name;
      const price = document.createElement("strong");
      price.textContent = menu.priceText;
      line.append(menuName, price);
      menus.append(line);
    }
    if (store.menus.length === 0) {
      const line = document.createElement("li");
      line.textContent = "등록된 메뉴가 없습니다.";
      menus.append(line);
    }

    const actions = document.createElement("div");
    actions.setAttribute("class", "card-actions");
    const inCompare = this.compareIds.includes(store.id);
    const compareButton = document.createElement("button");
    compareButton.type = "button";
    compareButton.setAttribute("class", inCompare ? "primary small" : "small");
    compareButton.setAttribute("data-action", inCompare ? "remove-compare" : "add-compare");
    compareButton.textContent = inCompare ? "비교에서 빼기" : "비교에 추가";
    compareButton.addEventListener("click", () => this.onToggleCompare(store.id));
    actions.append(compareButton);

    item.append(head, address, phone, menus, actions);
    return item;
  }

  /**
   * Draw the compare tray and hide its empty notice when it has stores.
   */
  renderCompare() {
    this.compareList.replaceChildren();
    const stores = [];
    for (const id of this.compareIds) {
      const store = Core.findStore(id);
      if (store) {
        stores.push(store);
      }
    }
    this.compareCount.textContent = `${stores.length}곳`;
    this.compareEmpty.hidden = stores.length > 0;
    for (const store of stores) {
      const card = Core.toCard(store);
      const item = document.createElement("li");
      item.setAttribute("class", "compare-item");
      item.setAttribute("data-store-id", String(store.id));
      const title = document.createElement("strong");
      title.textContent = card.name;
      const meta = document.createElement("span");
      meta.setAttribute("class", "compare-meta");
      meta.textContent = `${card.industry} · ${card.province} ${card.district} · 최저 ${card.minPriceText || "가격 미표기"}`;
      const menuText = document.createElement("p");
      menuText.setAttribute("class", "compare-menus");
      menuText.textContent = card.menus.map((menu) => `${menu.name} ${menu.priceText}`).join(" / ");
      const remove = document.createElement("button");
      remove.type = "button";
      remove.setAttribute("class", "ghost small");
      remove.textContent = "빼기";
      remove.addEventListener("click", () => this.onRemoveCompare(store.id));
      item.append(title, meta, menuText, remove);
      this.compareList.append(item);
    }
  }
}

// Start only on the site's page. The action bridge (bridge/bridge-actions.js) imports only
// pure modules and never this file.
if (typeof document !== "undefined" && document.querySelector("#results-list")) {
  App.page = new App();
  App.page.start();
}
