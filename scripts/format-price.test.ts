import { test } from "node:test";
import assert from "node:assert/strict";
import { formatPrice } from "../src/lib/utils.ts";

test("whole prices have no decimals, the others always have two", () => {
  assert.equal(formatPrice(125000), "€1,250");
  assert.equal(formatPrice(95050), "€950.50");
});
