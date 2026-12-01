// Plan-limit forecast: a straight line from the window's start, only when it would hit before reset.
// Run: node scripts/test-forecast.mjs  (Node 22.18+ reads the .ts file directly)
import assert from "node:assert";
import { fullAt } from "../src/forecast.ts";

const at = (s) => Date.parse(`2026-06-15T${s}:00Z`);
const limit = (used_percent, extra) => ({ window: "5-hour", used_percent, resets_at: "2026-06-15T15:00:00Z", as_of: null, ...extra });

// Window 10:00-15:00. 50 % after 2 h -> full at 14:00.
assert.equal(fullAt(limit(50), at("12:00")), at("14:00"));
// Measured at 12:00, read at 13:00: still 14:00.
assert.equal(fullAt(limit(50, { as_of: "2026-06-15T12:00:00Z" }), at("13:00")), at("14:00"));
assert.equal(fullAt(limit(20), at("12:00")), null); // resets first
assert.equal(fullAt(limit(9), at("10:10")), null); // too early to say
assert.equal(fullAt(limit(100), at("12:00")), null);
assert.equal(fullAt(limit(50, { resets_at: null }), at("12:00")), null);
assert.equal(fullAt(limit(50, { window: "Something else" }), at("12:00")), null);
console.log("forecast: ok");
