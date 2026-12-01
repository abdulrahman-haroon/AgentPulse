// The graph layout must stay put however many sessions a project has (it once flew apart).
// Run: node scripts/test-graph-layout.mjs  (Node 22.18+ reads the .ts file directly)
import { step } from "../src/components/graphLayout.ts";

for (const [projects, per] of [[3, 4], [18, 12], [1, 80], [1, 300]]) {
  const points = new Map();
  const links = [];
  let i = 0;
  const add = (id) => {
    const angle = i * 2.4;
    const r = 12 * Math.sqrt(++i);
    points.set(id, { x: r * Math.cos(angle), y: r * Math.sin(angle), vx: 0, vy: 0 });
  };
  for (let p = 0; p < projects; p++) {
    add(`p${p}`);
    for (let s = 0; s < per; s++) {
      add(`s${p}.${s}`);
      links.push([`p${p}`, `s${p}.${s}`]);
    }
  }
  for (let alpha = 1; alpha > 0.01; alpha *= 0.98) step(points, links, alpha);
  const radius = [...points.values()].map((p) => Math.hypot(p.x, p.y)).sort((a, b) => a - b);
  const [median, farthest] = [radius[radius.length >> 1], radius.at(-1)];
  console.log(`${projects} x ${per}: median ${median.toFixed(0)}, farthest ${farthest.toFixed(0)}`);
  if (!(farthest < 3000 && farthest < median * 6)) throw new Error("layout blew up");
}
console.log("ok");
