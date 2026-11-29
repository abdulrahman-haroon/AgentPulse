// Self-check for the graph layout: `node scripts/test-graph.mjs` (Node 22.18+ reads the .ts directly).
import assert from "node:assert";
import { step } from "../src/components/graphLayout.ts";

const at = (x, y) => ({ x, y, vx: 0, vy: 0 });
const points = new Map([["p", at(0, 0)], ["a", at(1, 0)], ["b", at(1, 0)], ["far", at(900, 900)]]);
const links = [["p", "a"], ["p", "b"], ["far", "missing"]];
for (let alpha = 1; alpha > 0.005; alpha *= 0.985) step(points, links, alpha);

const dist = (m, n) => Math.hypot(points.get(m).x - points.get(n).x, points.get(m).y - points.get(n).y);
for (const p of points.values()) assert(Number.isFinite(p.x) && Number.isFinite(p.y), "positions stay finite");
assert(dist("a", "b") > 20, "stacked nodes separate");
assert(dist("p", "a") < 120 && dist("p", "b") < 120, "linked nodes stay close");
assert(Math.hypot(points.get("far").x, points.get("far").y) < 400, "loose nodes drift to the centre");

const held = new Map([["h", at(50, 50)], ["o", at(51, 50)]]);
step(held, [], 1, "h");
assert.deepStrictEqual([held.get("h").x, held.get("h").y], [50, 50], "the held node doesn't move");
console.log("graph layout ok");
