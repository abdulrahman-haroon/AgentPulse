import assert from "node:assert/strict";
import { crossings, edgeShape, layout, nodeWidth, ranks } from "../src/components/blueprintLayout.ts";

const node = (id, group = null, label = id) => ({ id, label, shape: "box", external: false, group });
const make = (ids, edges, direction = "TD", groups = []) => ({
  direction,
  nodes: ids.map((i) => (typeof i === "string" ? node(i) : node(...i))),
  edges: edges.map(([from, to]) => ({ from, to, label: null })),
  groups,
});
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const noOverlaps = (l) => {
  const all = [...l.placed.values()];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(!overlap(all[i], all[j]), `${all[i].id} overlaps ${all[j].id}`);
};

const chain = make(["a", "b", "c"], [["a", "b"], ["b", "c"]]);
assert.deepEqual([...ranks(chain)], [["a", 0], ["b", 1], ["c", 2]]);

const cycle = make(["a", "b", "c"], [["a", "b"], ["b", "c"], ["c", "a"]]);
assert.ok([...ranks(cycle).values()].every((r) => r <= 3));
assert.equal(ranks(make(["a"], [["a", "a"]])).get("a"), 0);
assert.equal(layout(make(["a"], [["a", "ghost"]])).placed.size, 1);

const top = layout(chain);
assert.ok(top.placed.get("c").y > top.placed.get("a").y);
noOverlaps(top);

const lr = layout(make(["a", "b"], [["a", "b"]], "LR"));
assert.ok(lr.placed.get("b").x > lr.placed.get("a").x);
const rl = layout(make(["a", "b"], [["a", "b"]], "RL"));
assert.ok(rl.placed.get("b").x < rl.placed.get("a").x);
noOverlaps(lr);
noOverlaps(rl);

assert.ok(nodeWidth("x") >= 112 && nodeWidth("x".repeat(100)) <= 200);
const longLabel = layout(make([["a", null, "A fairly long component name"], "b"], [["a", "b"]]));
assert.ok(longLabel.placed.get("a").w > longLabel.placed.get("b").w);

const cross = make(["r", "s", "a", "b", "c", "d"], [["r", "a"], ["r", "b"], ["s", "c"], ["s", "d"], ["a", "d"], ["b", "c"]]);
const laid = layout(cross);
noOverlaps(laid);
assert.ok(crossings(cross, laid.placed) <= 1, `crossings ${crossings(cross, laid.placed)}`);

const grouped = make([["a", "g1"], ["b", "g2"], ["c", "g1"], ["d", "g2"]], [["a", "b"], ["c", "d"]], "TD", [{ id: "g1", title: "G1" }, { id: "g2", title: "G2" }]);
const g = layout(grouped);
noOverlaps(g);

const shape = edgeShape(top.placed.get("a"), top.placed.get("b"), "TD");
assert.match(shape.path, /^M[\d. -]+C/);
assert.ok(Number.isFinite(shape.mid.x) && Number.isFinite(shape.mid.y));
const back = edgeShape(top.placed.get("c"), top.placed.get("a"), "TD");
assert.ok(!back.path.includes("NaN"));

const big = make(Array.from({ length: 200 }, (_, i) => `n${i}`), Array.from({ length: 199 }, (_, i) => [`n${i}`, `n${i + 1}`]));
const t0 = Date.now();
assert.equal(layout(big).placed.size, 200);
assert.ok(Date.now() - t0 < 2000);

const wideNodes = make(["r", ...Array.from({ length: 60 }, (_, i) => `c${i}`)], Array.from({ length: 60 }, (_, i) => ["r", `c${i}`]));
const t1 = Date.now();
noOverlaps(layout(wideNodes));
assert.ok(Date.now() - t1 < 2000);

console.log("blueprint layout ok");
