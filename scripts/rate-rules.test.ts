import { test } from "node:test";
import assert from "node:assert/strict";
import { limitWindow } from "../src/lib/rate-rules.ts";

const MINUTE_MS = 60_000;
const ip = "203.0.113.7";

test("requests in the same minute share one counter", () => {
  const first = limitWindow("auth:login", ip, MINUTE_MS, 120_000);
  assert.equal(limitWindow("auth:login", ip, MINUTE_MS, 179_999).key, first.key);
  assert.notEqual(limitWindow("auth:login", ip, MINUTE_MS, 180_000).key, first.key);
});

test("each action and each visitor has its own counter", () => {
  const login = limitWindow("auth:login", ip, MINUTE_MS, 0).key;
  assert.notEqual(limitWindow("reviews:create", ip, MINUTE_MS, 0).key, login);
  assert.notEqual(limitWindow("auth:login", "203.0.113.8", MINUTE_MS, 0).key, login);
});

test("the visitor address is never stored in clear", () => {
  assert.equal(limitWindow("auth:login", ip, MINUTE_MS, 0).key.includes(ip), false);
});

test("the wait ends when the window ends", () => {
  assert.equal(limitWindow("auth:login", ip, MINUTE_MS, 130_000).resetAt, 180_000);
});
