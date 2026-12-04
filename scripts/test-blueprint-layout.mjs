import assert from "node:assert/strict";
import { layout, ranks, NODE_W, NODE_H } from "../src/components/blueprintLayout.ts";

const node = (id) => ({ id, label: id, shape: "box", external: false, group: null });
const make = (ids, edges, direction = "TD") => ({
  direction,
  nodes: ids.map(node),
  edges: edges.map(([from, to]) => ({ from, to, label: null })),
  groups: [],
});

const chain = make(["a", "b", "c"], [["a", "b"], ["b", "c"]]);
assert.deepEqual([...ranks(chain)], [["a", 0], ["b", 1], ["c", 2]]);

const cycle = make(["a", "b", "c"], [["a", "b"], ["b", "c"], ["c", "a"]]);
const cycleRanks = ranks(cycle);
assert.ok([...cycleRanks.values()].every((r) => r <= 3));

const self = make(["a"], [["a", "a"]]);
assert.equal(ranks(self).get("a"), 0);

const dangling = make(["a"], [["a", "ghost"]]);
assert.equal(layout(dangling).placed.size, 1);

const top = layout(chain);
assert.ok(top.placed.get("c").y > top.placed.get("a").y);
assert.equal(top.placed.get("a").x, top.placed.get("c").x);

const lr = layout(make(["a", "b"], [["a", "b"]], "LR"));
assert.ok(lr.placed.get("b").x > lr.placed.get("a").x);
const rl = layout(make(["a", "b"], [["a", "b"]], "RL"));
assert.ok(rl.placed.get("b").x < rl.placed.get("a").x);

const wide = layout(make(["r", "x", "y", "z"], [["r", "x"], ["r", "y"], ["r", "z"]]));
const xs = ["x", "y", "z"].map((id) => wide.placed.get(id).x);
assert.equal(new Set(xs).size, 3);
assert.ok(wide.width >= 3 * NODE_W && wide.height >= 2 * NODE_H);

const big = make(Array.from({ length: 200 }, (_, i) => `n${i}`), Array.from({ length: 199 }, (_, i) => [`n${i}`, `n${i + 1}`]));
const t0 = Date.now();
assert.equal(layout(big).placed.size, 200);
assert.ok(Date.now() - t0 < 2000);

console.log("blueprint layout ok");
