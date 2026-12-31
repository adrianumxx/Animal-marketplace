import { test } from "node:test";
import assert from "node:assert/strict";
import { pickFilters, toApiParams, toSavedParams, updateFilters } from "../src/lib/search-params.ts";

test("prices go to the API in cents and the query is renamed", () => {
  assert.deepEqual(toApiParams({ q: "golden", max_price: "1500", min_price: "abc" }), { search: "golden", max_price: "150000" });
});
test("changing a filter returns to page one, paging keeps the filters", () => {
  assert.deepEqual(updateFilters({ species: "dogs", page: "3" }, { species: "cats" }), { species: "cats" });
  assert.deepEqual(updateFilters({ species: "dogs" }, { page: "2" }), { species: "dogs", page: "2" });
  assert.deepEqual(updateFilters({ species: "dogs" }, { species: "" }), {});
});
test("unknown parameters are ignored and saved searches skip sort and page", () => {
  assert.deepEqual(pickFilters([["utm", "x"], ["q", "a"]]), { q: "a" });
  assert.deepEqual(toSavedParams({ q: "a", sort: "newest", page: "2" }), { q: "a" });
});
