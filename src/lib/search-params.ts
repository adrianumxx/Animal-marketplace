/** Filters live in the page address, with prices in euros. The API and saved-search matching use cents. */
export type SearchFilters = Record<string, string>;

const FILTER_KEYS = ["q", "species", "location", "min_price", "max_price", "min_age", "max_age", "verified", "pedigree", "guarantee", "type", "sort", "page"];
const VIEW_ONLY_KEYS = ["sort", "page"];
const PRICE_KEYS = ["min_price", "max_price"];
const CENTS = 100;

export function pickFilters(entries: Iterable<[string, string]>): SearchFilters {
  return Object.fromEntries([...entries].filter(([key, value]) => FILTER_KEYS.includes(key) && value !== ""));
}

/** Merge a change; every change except paging goes back to the first page. */
export function updateFilters(current: SearchFilters, patch: SearchFilters): SearchFilters {
  const merged = { ...current, ...("page" in patch ? {} : { page: "" }), ...patch };
  return pickFilters(Object.entries(merged));
}

export function toApiParams(filters: SearchFilters): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filters).flatMap(([key, value]): [string, string][] => {
      if (key === "q") return [["search", value]];
      if (!PRICE_KEYS.includes(key)) return [[key, value]];
      const euros = Number.parseInt(value, 10);
      return Number.isFinite(euros) && euros > 0 ? [[key, String(euros * CENTS)]] : [];
    })
  );
}

export function toSavedParams(filters: SearchFilters): SearchFilters {
  return Object.fromEntries(Object.entries(filters).filter(([key]) => !VIEW_ONLY_KEYS.includes(key)));
}
