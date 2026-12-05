// Insights maths: model rates, findings with a dollar figure, month projection, week over week.
// Run: node scripts/test-analytics.mjs  (Node 22.18+ reads the .ts file directly)
import assert from "node:assert";
import { activeDays, busiestDay, findings, modelStats, projection, rates, weekdayAverages, weekOverWeek } from "../src/analytics.ts";
import { creditAmount, credits, creditsHint, creditValue, money } from "../src/format.ts";

assert.equal(credits(null), "Credits unavailable");
assert.equal(credits({ used: 0, partial: false }), "0 AI credits");
assert.equal(credits({ used: 5, partial: true }), "5 AI credits · partial");
assert.equal(credits({ used: 5, partial: true }, false), "5 AI credits");
assert.ok(credits({ used: 0.000000001, partial: false }).startsWith("<"));
assert.ok(creditsHint({ used: 5, partial: true }).includes("Some usage records"));
assert.equal(creditAmount({ used: 127.834, partial: false }), new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(127.834));
assert.equal(creditValue({ used: 127.834, partial: false }), `≈${money(1.27834)}`);
assert.equal(creditValue({ used: 0, partial: false }), `≈${money(0)}`);
assert.equal(creditValue({ used: 0.01, partial: true }), `<${money(0.01)}`);

const row = (o) => ({ project: "p", model: "opus", cost: 1, tokens: 1_000_000, requests: 20, active_secs: 3600, title: "t", last_active: "2026-06-15T10:00:00Z", provider: "claude", ...o });

const stats = modelStats([row({ cost: 10 }), row({ model: "haiku", cost: 1 }), row({ model: "free", cost: 0 })]);
assert.deepEqual(stats.map((m) => [m.model, m.perMTok]), [["opus", 10], ["haiku", 1]]);

const light = [row({ cost: 5, requests: 5 }), row({ cost: 4, requests: 8 }), row({ model: "haiku", cost: 1, requests: 30 })];
const f = findings(light);
assert.equal(f[0].id, "light-on-heavy");
assert.equal(Math.round(f[0].saving), 7);
assert.deepEqual(findings([row({ cost: 5, requests: 5 })]), []);

const mixed = [...Array(3).fill(0).map(() => row({ cost: 2, requests: 40 })), row({ cost: 40, requests: 200 })];
const long = findings(mixed).find((x) => x.id === "long-sessions");
assert.ok(long && long.title.includes("4.0×"));

assert.deepEqual(rates([row({ cost: 6, requests: 30, active_secs: 7200 }), row({ cost: 0 })]), { perSession: 6, perHour: 3, perRequest: 0.2 });

const p = projection(30, "2026-06-10");
assert.deepEqual([p.spent, p.projected, p.length], [30, 90, 30]);
assert.equal(activeDays([{ requests: 1 }, { requests: 0 }, { requests: 2 }]), 2);

const days = Array.from({ length: 14 }, (_, i) => ({ date: `2026-06-${String(i + 1).padStart(2, "0")}`, cost: i < 7 ? 1 : 2 }));
const w = weekOverWeek(days);
assert.deepEqual([w.this7, w.prev7, w.change], [14, 7, 100]);
assert.equal(weekOverWeek(days.slice(7)).change, null);
assert.equal(busiestDay([{ date: "a", cost: 1 }, { date: "b", cost: 3 }]).date, "b");
assert.equal(busiestDay([]), null);

const wd = weekdayAverages([{ date: "2026-06-15", cost: 4 }, { date: "2026-06-22", cost: 2 }, { date: "2026-06-16", cost: 5 }]);
assert.deepEqual(wd.slice(0, 2), [3, 5]);
console.log("analytics ok");
