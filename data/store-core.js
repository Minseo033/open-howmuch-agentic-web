// Pure query and statistics functions over the public good-price store snapshot.
//
// This module touches no DOM, so the page (script.js), the site actions
// (site-actions.js) and the action bridge used by other agent sites
// (bridge/bridge-actions.js) all read the same data with the same rules.
import { STORES, DATASET } from "./stores.js";

/**
 * Sort orders a search accepts.
 */
export const SORTS = ["price_asc", "price_desc", "name"];

/**
 * Most stores that fit in the page's compare list.
 */
export const MAX_COMPARE = 4;

/**
 * Largest page size a search accepts.
 */
export const RESULT_LIMIT_MAX = 30;

/**
 * Largest budget a search accepts, in won.
 */
export const MAX_PRICE_LIMIT = 1000000;

/**
 * The highest store id in the snapshot.
 */
export const STORE_ID_MAX = STORES.length;

/**
 * Format a whole number with thousands separators, such as "11,207".
 *
 * :param value: A whole number.
 * :return: The formatted text.
 */
export function formatCount(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Format an amount in won as the page shows it, such as "5,000원".
 *
 * :param amount: A whole number of won.
 * :return: The formatted text.
 */
export function formatWon(amount) {
  return `${formatCount(amount)}원`;
}

/**
 * List each province in the snapshot with its store count, largest first.
 *
 * :return: One entry per province.
 */
export function provinceCounts() {
  return countBy("province");
}

/**
 * List each industry in the snapshot with its store count, largest first.
 *
 * :return: One entry per industry.
 */
export function industryCounts() {
  return countBy("industry");
}

/**
 * Count stores by one field of a store record.
 *
 * :param field: "province" or "industry".
 * :return: Sorted [{name, storeCount}] entries, largest first.
 */
function countBy(field) {
  const counts = new Map();
  for (const store of STORES) {
    const key = store[field];
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .filter(([name]) => name)
    .map(([name, storeCount]) => ({ name: name, storeCount: storeCount }))
    .sort((a, b) => b.storeCount - a.storeCount || a.name.localeCompare(b.name, "ko"));
}

/**
 * Province names in the snapshot, largest first.
 */
export const PROVINCES = provinceCounts().map((entry) => entry.name);

/**
 * Industry names in the snapshot, largest first.
 */
export const INDUSTRIES = industryCounts().map((entry) => entry.name);

/**
 * Describe a dataset-level failure the site refuses, or null when it is valid.
 *
 * :param reason: The message the visitor reads.
 * :param field: The argument that was refused.
 * :return: The refusal object.
 */
function refusal(reason, field) {
  return { ok: false, reason: reason, field: field };
}

/**
 * Find a store by id.
 *
 * :param storeId: The store id.
 * :return: The store record, or null.
 */
export function findStore(storeId) {
  if (!Number.isInteger(storeId) || storeId < 1 || storeId > STORES.length) {
    return null;
  }
  return STORES[storeId - 1];
}

/**
 * The lowest numeric menu price of a store, or null when it has no priced menu.
 *
 * :param store: The store record.
 * :return: The price in won, or null.
 */
export function minPrice(store) {
  let lowest = null;
  for (const menu of store.menus) {
    const price = menu[1];
    if (typeof price === "number" && (lowest === null || price < lowest)) {
      lowest = price;
    }
  }
  return lowest;
}

/**
 * Describe one menu offer as the model and the page read it.
 *
 * :param menu: [name, price, optional rawPriceText] from the snapshot.
 * :return: {name, price, priceText} and rawPrice when the snapshot had odd wording.
 */
function menuOffer(menu) {
  const [name, price, raw] = menu;
  const offer = {
    name: name,
    price: typeof price === "number" ? price : null,
    priceText: typeof price === "number" ? formatWon(price) : (raw || "가격 미표기"),
  };
  if (raw) {
    offer.rawPrice = raw;
  }
  return offer;
}

/**
 * Describe a store for search results and comparisons.
 *
 * :param store: The store record.
 * :return: The public card for the store.
 */
export function toCard(store) {
  const lowest = minPrice(store);
  return {
    id: store.id,
    name: store.name,
    province: store.province,
    district: store.district,
    industry: store.industry,
    phone: store.phone,
    address: store.address,
    minPrice: lowest,
    minPriceText: lowest === null ? "" : formatWon(lowest),
    menus: store.menus.map(menuOffer),
  };
}

/**
 * Describe a store with its coordinates and how many stores share its area and industry.
 *
 * :param store: The store record.
 * :return: The full public record.
 */
export function toRecord(store) {
  const card = toCard(store);
  card.lat = store.lat;
  card.lng = store.lng;
  card.sameAreaCount = STORES.filter((other) => other.district === store.district && other.industry === store.industry).length;
  return card;
}

/**
 * Split a search query into lowercase words.
 *
 * :param query: The query text.
 * :return: The words; empty when the query is blank.
 */
function queryTokens(query) {
  return String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
}

/**
 * Build the searchable text of a store: its name, menus, industry and address.
 *
 * :param store: The store record.
 * :return: The lowercase text.
 */
function haystack(store) {
  const parts = [store.name, store.industry, store.province, store.district, store.address];
  for (const menu of store.menus) {
    parts.push(menu[0]);
  }
  return parts.join(" ").toLowerCase();
}

/**
 * Check search arguments and return the normalized filters, or a refusal.
 *
 * :param args: Search arguments: query, province, district, industry, maxPrice, sort, limit.
 * :return: {ok: true, filters} or a refusal.
 */
export function normalizeSearchArgs(args) {
  const input = args || {};
  const filters = {
    query: "",
    province: "",
    district: "",
    industry: "",
    maxPrice: null,
    sort: "price_asc",
    limit: 20,
  };
  if (input.query !== undefined && input.query !== null) {
    if (typeof input.query !== "string") {
      return refusal("검색어는 문자열이어야 합니다.", "query");
    }
    const query = input.query.trim();
    if (query.length > 60) {
      return refusal("검색어는 60자 이하로 입력해 주세요.", "query");
    }
    filters.query = query;
  }
  if (input.province !== undefined && input.province !== null && input.province !== "") {
    if (!PROVINCES.includes(input.province)) {
      return refusal(`알 수 없는 시도입니다: ${input.province}`, "province");
    }
    filters.province = input.province;
  }
  if (input.district !== undefined && input.district !== null && input.district !== "") {
    if (typeof input.district !== "string") {
      return refusal("시군구는 문자열이어야 합니다.", "district");
    }
    const district = input.district.trim();
    if (district.length > 30) {
      return refusal("시군구는 30자 이하로 입력해 주세요.", "district");
    }
    filters.district = district;
  }
  if (input.industry !== undefined && input.industry !== null && input.industry !== "") {
    if (!INDUSTRIES.includes(input.industry)) {
      return refusal(`알 수 없는 업종입니다: ${input.industry}`, "industry");
    }
    filters.industry = input.industry;
  }
  if (input.maxPrice !== undefined && input.maxPrice !== null && input.maxPrice !== "") {
    const maxPrice = input.maxPrice;
    if (!Number.isInteger(maxPrice) || maxPrice < 0 || maxPrice > MAX_PRICE_LIMIT) {
      return refusal(`최대 가격은 0원에서 ${formatWon(MAX_PRICE_LIMIT)} 사이의 정수여야 합니다.`, "maxPrice");
    }
    filters.maxPrice = maxPrice;
  }
  if (input.sort !== undefined && input.sort !== null && input.sort !== "") {
    if (!SORTS.includes(input.sort)) {
      return refusal(`정렬 방식은 ${SORTS.join(", ")} 중 하나여야 합니다.`, "sort");
    }
    filters.sort = input.sort;
  }
  if (input.limit !== undefined && input.limit !== null && input.limit !== "") {
    const limit = input.limit;
    if (!Number.isInteger(limit) || limit < 1 || limit > RESULT_LIMIT_MAX) {
      return refusal(`결과 수는 1에서 ${RESULT_LIMIT_MAX} 사이의 정수여야 합니다.`, "limit");
    }
    filters.limit = limit;
  }
  return { ok: true, filters: filters };
}

/**
 * Filter the snapshot by search filters.
 *
 * :param filters: Normalized filters from normalizeSearchArgs.
 * :return: The matching store records, in the requested order.
 */
export function filterStores(filters) {
  const tokens = queryTokens(filters.query);
  const matched = [];
  for (const store of STORES) {
    if (filters.province && store.province !== filters.province) {
      continue;
    }
    if (filters.district && store.district !== filters.district) {
      continue;
    }
    if (filters.industry && store.industry !== filters.industry) {
      continue;
    }
    if (filters.maxPrice !== null) {
      const lowest = minPrice(store);
      if (lowest === null || lowest > filters.maxPrice) {
        continue;
      }
    }
    if (tokens.length) {
      const text = haystack(store);
      if (!tokens.every((token) => text.includes(token))) {
        continue;
      }
    }
    matched.push(store);
  }
  return matched.sort(compareStores.bind(null, filters.sort));
}

/**
 * Order two stores for a search.
 *
 * :param sort: The sort order from the filters.
 * :param a: A store record.
 * :param b: A store record.
 * :return: A negative, zero or positive number.
 */
function compareStores(sort, a, b) {
  const priceA = minPrice(a);
  const priceB = minPrice(b);
  if (sort === "name") {
    return a.name.localeCompare(b.name, "ko") || a.id - b.id;
  }
  if (sort === "price_desc") {
    const lowA = priceA === null ? -1 : priceA;
    const lowB = priceB === null ? -1 : priceB;
    return lowB - lowA || a.name.localeCompare(b.name, "ko") || a.id - b.id;
  }
  const lowA = priceA === null ? Number.POSITIVE_INFINITY : priceA;
  const lowB = priceB === null ? Number.POSITIVE_INFINITY : priceB;
  if (lowA !== lowB) {
    return lowA - lowB;
  }
  return a.name.localeCompare(b.name, "ko") || a.id - b.id;
}

/**
 * Describe the filters that were applied, for the model and the page.
 *
 * :param filters: Normalized filters.
 * :return: A plain object with the filter values and readable price bounds.
 */
function echoFilters(filters) {
  return {
    query: filters.query,
    province: filters.province,
    district: filters.district,
    industry: filters.industry,
    maxPrice: filters.maxPrice,
    maxPriceText: filters.maxPrice === null ? "" : formatWon(filters.maxPrice),
    sort: filters.sort,
    limit: filters.limit,
  };
}

/**
 * Search the snapshot and return matching stores as cards. Changes nothing.
 *
 * :param args: Search arguments: query, province, district, industry, maxPrice, sort, limit.
 * :return: {ok: true, filters, totalCount, returned, stores} or a refusal.
 */
export function searchStores(args) {
  const normalized = normalizeSearchArgs(args);
  if (!normalized.ok) {
    return normalized;
  }
  const filters = normalized.filters;
  const matched = filterStores(filters);
  const page = matched.slice(0, filters.limit);
  return {
    ok: true,
    filters: echoFilters(filters),
    totalCount: matched.length,
    returned: page.length,
    stores: page.map(toCard),
  };
}

/**
 * Read one store by id. Changes nothing.
 *
 * :param storeId: The store id.
 * :return: {ok: true, store} or a refusal.
 */
export function getStore(storeId) {
  const store = findStore(storeId);
  if (store === null) {
    return refusal(`매장 id ${storeId}를 찾을 수 없습니다. id는 1에서 ${STORES.length} 사이의 정수입니다.`, "storeId");
  }
  return { ok: true, store: toRecord(store) };
}

/**
 * Compare two to four stores. Changes nothing.
 *
 * :param storeIds: The store ids, in the order the visitor named them.
 * :return: {ok: true, stores, sharedMenus, cheapestOffer} or a refusal.
 */
export function compareStoresByIds(storeIds) {
  if (!Array.isArray(storeIds) || storeIds.length < 2 || storeIds.length > MAX_COMPARE) {
    return refusal(`비교할 매장 id를 2개에서 ${MAX_COMPARE}개까지 주세요.`, "storeIds");
  }
  const seen = new Set();
  const stores = [];
  for (const storeId of storeIds) {
    const store = findStore(storeId);
    if (store === null) {
      return refusal(`매장 id ${storeId}를 찾을 수 없습니다.`, "storeIds");
    }
    if (seen.has(storeId)) {
      return refusal(`매장 id ${storeId}가 중복되었습니다.`, "storeIds");
    }
    seen.add(storeId);
    stores.push(store);
  }
  // Group identical menu names offered by two or more of the compared stores.
  const groups = new Map();
  for (const store of stores) {
    for (const menu of store.menus) {
      const name = menu[0];
      if (!groups.has(name)) {
        groups.set(name, []);
      }
      const offers = groups.get(name);
      if (!offers.some((offer) => offer.storeId === store.id)) {
        offers.push({
          storeId: store.id,
          storeName: store.name,
          price: typeof menu[1] === "number" ? menu[1] : null,
          priceText: typeof menu[1] === "number" ? formatWon(menu[1]) : (menu[2] || "가격 미표기"),
        });
      }
    }
  }
  const sharedMenus = [...groups.entries()]
    .filter(([name, offers]) => offers.length >= 2 && offers.some((offer) => offer.price !== null))
    .map(([menu, offers]) => ({ menu: menu, offers: offers }))
    .sort((a, b) => b.offers.length - a.offers.length || a.menu.localeCompare(b.menu, "ko"));
  let cheapestOffer = null;
  for (const store of stores) {
    for (const menu of store.menus) {
      if (typeof menu[1] !== "number") {
        continue;
      }
      if (cheapestOffer === null || menu[1] < cheapestOffer.price) {
        cheapestOffer = {
          storeId: store.id,
          storeName: store.name,
          menu: menu[0],
          price: menu[1],
          priceText: formatWon(menu[1]),
        };
      }
    }
  }
  return {
    ok: true,
    comparedCount: stores.length,
    stores: stores.map(toCard),
    sharedMenus: sharedMenus,
    cheapestOffer: cheapestOffer,
  };
}

/**
 * The median of sorted numbers, rounded to a whole number.
 *
 * :param numbers: The numbers, already sorted ascending.
 * :return: The median, or null when the list is empty.
 */
function medianOf(numbers) {
  if (numbers.length === 0) {
    return null;
  }
  const middle = Math.floor(numbers.length / 2);
  if (numbers.length % 2 === 1) {
    return numbers[middle];
  }
  return Math.round((numbers[middle - 1] + numbers[middle]) / 2);
}

/**
 * Summarize menu prices in the snapshot for an area, an industry and/or a menu keyword.
 *
 * :param args: Filters: province, district, industry, menu.
 * :return: {ok: true, offerCount, ...} or a refusal.
 */
export function summarizePrices(args) {
  const input = args || {};
  const filters = { province: "", district: "", industry: "", menu: "" };
  if (input.province !== undefined && input.province !== null && input.province !== "") {
    if (!PROVINCES.includes(input.province)) {
      return refusal(`알 수 없는 시도입니다: ${input.province}`, "province");
    }
    filters.province = input.province;
  }
  if (input.district !== undefined && input.district !== null && input.district !== "") {
    if (typeof input.district !== "string") {
      return refusal("시군구는 문자열이어야 합니다.", "district");
    }
    filters.district = input.district.trim();
    if (filters.district.length > 30) {
      return refusal("시군구는 30자 이하로 입력해 주세요.", "district");
    }
  }
  if (input.industry !== undefined && input.industry !== null && input.industry !== "") {
    if (!INDUSTRIES.includes(input.industry)) {
      return refusal(`알 수 없는 업종입니다: ${input.industry}`, "industry");
    }
    filters.industry = input.industry;
  }
  if (input.menu !== undefined && input.menu !== null && input.menu !== "") {
    if (typeof input.menu !== "string") {
      return refusal("메뉴 검색어는 문자열이어야 합니다.", "menu");
    }
    filters.menu = input.menu.trim();
    if (filters.menu.length > 40) {
      return refusal("메뉴 검색어는 40자 이하로 입력해 주세요.", "menu");
    }
  }
  const keyword = filters.menu.toLowerCase();
  const offers = [];
  for (const store of STORES) {
    if (filters.province && store.province !== filters.province) {
      continue;
    }
    if (filters.district && store.district !== filters.district) {
      continue;
    }
    if (filters.industry && store.industry !== filters.industry) {
      continue;
    }
    for (const menu of store.menus) {
      if (keyword && !menu[0].toLowerCase().includes(keyword)) {
        continue;
      }
      if (typeof menu[1] !== "number") {
        continue;
      }
      offers.push({
        storeId: store.id,
        storeName: store.name,
        district: store.district,
        industry: store.industry,
        menu: menu[0],
        price: menu[1],
      });
    }
  }
  if (offers.length === 0) {
    return {
      ok: true,
      filters: filters,
      offerCount: 0,
      storeCount: 0,
      minPrice: null,
      maxPrice: null,
      medianPrice: null,
      averagePrice: null,
      minPriceText: "",
      maxPriceText: "",
      medianPriceText: "",
      averagePriceText: "",
      cheapest: [],
      menus: [],
    };
  }
  const prices = offers.map((offer) => offer.price).sort((a, b) => a - b);
  const total = prices.reduce((sum, price) => sum + price, 0);
  const min = prices[0];
  const max = prices[prices.length - 1];
  const median = medianOf(prices);
  const average = Math.round(total / prices.length);
  const storeCount = new Set(offers.map((offer) => offer.storeId)).size;
  const cheapest = [...offers]
    .sort((a, b) => a.price - b.price || a.storeId - b.storeId)
    .slice(0, 5)
    .map((offer) => ({
      storeId: offer.storeId,
      storeName: offer.storeName,
      district: offer.district,
      menu: offer.menu,
      price: offer.price,
      priceText: formatWon(offer.price),
    }));
  const byMenu = new Map();
  for (const offer of offers) {
    if (!byMenu.has(offer.menu)) {
      byMenu.set(offer.menu, []);
    }
    byMenu.get(offer.menu).push(offer.price);
  }
  const menus = [...byMenu.entries()]
    .map(([menu, values]) => {
      const sorted = [...values].sort((a, b) => a - b);
      const menuMedian = medianOf(sorted);
      return {
        menu: menu,
        offerCount: sorted.length,
        minPrice: sorted[0],
        minPriceText: formatWon(sorted[0]),
        medianPrice: menuMedian,
        medianPriceText: formatWon(menuMedian),
      };
    })
    .sort((a, b) => b.offerCount - a.offerCount || a.menu.localeCompare(b.menu, "ko"))
    .slice(0, 8);
  return {
    ok: true,
    filters: filters,
    offerCount: offers.length,
    storeCount: storeCount,
    minPrice: min,
    maxPrice: max,
    medianPrice: median,
    averagePrice: average,
    minPriceText: formatWon(min),
    maxPriceText: formatWon(max),
    medianPriceText: formatWon(median),
    averagePriceText: formatWon(average),
    cheapest: cheapest,
    menus: menus,
  };
}

/**
 * Describe the snapshot's coverage so an agent can see valid province and industry names.
 *
 * :return: Dataset facts with province and industry counts.
 */
export function coverage() {
  return {
    dataset: {
      totalStores: DATASET.totalStores,
      snapshotDate: DATASET.snapshotDate,
      sourceTitle: DATASET.sourceTitle,
      sourceUrl: DATASET.sourceUrl,
      licenseNote: DATASET.licenseNote,
    },
    provinces: provinceCounts(),
    industries: industryCounts(),
    districtsNote: "district은 시군구 이름 그대로 씁니다(예: 평택시, 강남구, 제주시). 주소 검색은 query로 할 수 있습니다.",
  };
}

/**
 * The page-only facts the assistant reads, by topic, with the id of the element that
 * holds each one in index.html.
 */
export const PAGE_FACTS = {
  dataSource: "data-note",
  priceNote: "price-note",
  scopeNote: "scope-note",
  networkNote: "network-note",
};

/**
 * Collapse whitespace in text read from a page, as the assistant sees it.
 *
 * :param text: The text.
 * :return: The text on one line.
 */
export function plain(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

/**
 * Read the page-only facts from a document of the page: the page itself, or the copy
 * the action bridge fetches (bridge/bridge-actions.js).
 *
 * :param doc: The page's document.
 * :param facts: The topic-to-id map, PAGE_FACTS by default.
 * :return: The facts by topic, each with its text and links.
 */
export function factsIn(doc, facts = PAGE_FACTS) {
  const result = {};
  for (const [topic, id] of Object.entries(facts)) {
    const element = doc.querySelector(`#${id}`);
    if (!element) {
      result[topic] = { text: "", links: [] };
      continue;
    }
    const links = [];
    // textContent leaves out a link's address, so read each href too.
    for (const link of element.querySelectorAll("a")) {
      links.push({ text: plain(link.textContent), href: link.href || link.getAttribute("href") });
    }
    result[topic] = { text: plain(element.textContent), links: links };
  }
  return result;
}
