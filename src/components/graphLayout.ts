// Force layout for the graph view: nodes push apart, links pull together, everything drifts to the centre.
export type Point = { x: number; y: number; vx: number; vy: number };

/** One frame. `alpha` is the remaining energy (1 → 0); `held` is the node under the pointer. */
export function step(points: Map<string, Point>, links: [string, string][], alpha: number, held?: string) {
  const all = [...points.values()];
  // shortcut: every pair every frame; fine for a few hundred nodes, use a quadtree beyond that.
  for (let i = 0; i < all.length; i++) {
    const a = all[i];
    for (let j = i + 1; j < all.length; j++) {
      const b = all[j];
      const dx = b.x - a.x || 0.5; // never exactly on top of each other
      const dy = b.y - a.y || 0.5;
      const d2 = Math.max(dx * dx + dy * dy, 100);
      const f = (500 * alpha) / d2;
      a.vx -= dx * f;
      a.vy -= dy * f;
      b.vx += dx * f;
      b.vy += dy * f;
    }
  }
  for (const [from, to] of links) {
    const a = points.get(from);
    const b = points.get(to);
    if (!a || !b) continue;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const f = ((d - 55) / d) * 0.12 * alpha;
    a.vx += dx * f;
    a.vy += dy * f;
    b.vx -= dx * f;
    b.vy -= dy * f;
  }
  for (const [id, p] of points) {
    p.vx -= p.x * 0.05 * alpha;
    p.vy -= p.y * 0.05 * alpha;
    p.vx *= 0.82;
    p.vy *= 0.82;
    if (id === held) {
      p.vx = p.vy = 0;
      continue;
    }
    p.x += p.vx;
    p.y += p.vy;
  }
}
