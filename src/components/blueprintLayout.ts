export type Shape = "box" | "round" | "store";
export type DiagramNode = { id: string; label: string; shape: Shape; external: boolean; group: string | null };
export type DiagramEdge = { from: string; to: string; label: string | null };
export type DiagramGroup = { id: string; title: string };
export type Diagram = { direction: string; nodes: DiagramNode[]; edges: DiagramEdge[]; groups: DiagramGroup[] };

export const NODE_W = 150;
export const NODE_H = 44;
const GAP_X = 40;
const GAP_Y = 64;

export type Placed = { id: string; x: number; y: number };
export type Layout = { placed: Map<string, Placed>; width: number; height: number };

export function ranks(diagram: Diagram): Map<string, number> {
  const rank = new Map(diagram.nodes.map((n) => [n.id, 0]));
  const cap = diagram.nodes.length;
  for (let pass = 0; pass < cap; pass++) {
    let moved = false;
    for (const e of diagram.edges) {
      const from = rank.get(e.from);
      const to = rank.get(e.to);
      if (from === undefined || to === undefined || e.from === e.to) continue;
      if (to < from + 1 && from + 1 <= cap) {
        rank.set(e.to, from + 1);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return rank;
}

export function layout(diagram: Diagram): Layout {
  const rank = ranks(diagram);
  const columns = new Map<number, string[]>();
  for (const n of diagram.nodes) {
    const r = rank.get(n.id) ?? 0;
    columns.set(r, [...(columns.get(r) ?? []), n.id]);
  }
  const depth = Math.max(0, ...columns.keys()) + 1;
  const breadth = Math.max(1, ...[...columns.values()].map((c) => c.length));
  const horizontal = diagram.direction === "LR" || diagram.direction === "RL";
  const reversed = diagram.direction === "RL";
  const stepAlong = (horizontal ? NODE_W : NODE_H) + (horizontal ? GAP_X : GAP_Y);
  const stepAcross = (horizontal ? NODE_H : NODE_W) + (horizontal ? GAP_Y / 2 : GAP_X);
  const placed = new Map<string, Placed>();
  for (const [r, ids] of columns) {
    const along = (reversed ? depth - 1 - r : r) * stepAlong;
    const offset = ((breadth - ids.length) * stepAcross) / 2;
    ids.forEach((id, i) => {
      const across = offset + i * stepAcross;
      placed.set(id, horizontal ? { id, x: along, y: across } : { id, x: across, y: along });
    });
  }
  const width = horizontal ? (depth - 1) * stepAlong + NODE_W : (breadth - 1) * stepAcross + NODE_W;
  const height = horizontal ? (breadth - 1) * stepAcross + NODE_H : (depth - 1) * stepAlong + NODE_H;
  return { placed, width, height };
}
