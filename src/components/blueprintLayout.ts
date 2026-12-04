export type Shape = "box" | "round" | "store";
export type DiagramNode = { id: string; label: string; shape: Shape; external: boolean; group: string | null };
export type DiagramEdge = { from: string; to: string; label: string | null };
export type DiagramGroup = { id: string; title: string };
export type Diagram = { direction: string; nodes: DiagramNode[]; edges: DiagramEdge[]; groups: DiagramGroup[] };

export const NODE_H = 46;
const MIN_W = 112;
const MAX_W = 200;
const CHAR_W = 7.4;
const GAP_ALONG = 84;
const GAP_LABELLED = 132;
const GAP_ACROSS = 28;
const SWEEPS = 4;

export type Placed = { id: string; x: number; y: number; w: number; h: number };
export type Layout = { placed: Map<string, Placed>; width: number; height: number };

export const nodeWidth = (label: string) => Math.min(MAX_W, Math.max(MIN_W, Math.round(label.length * CHAR_W) + 36));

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

function order(diagram: Diagram, rank: Map<string, number>): string[][] {
  const groupIndex = new Map(diagram.groups.map((g, i) => [g.id, i + 1]));
  const rows: string[][] = [];
  for (const n of diagram.nodes) {
    const r = rank.get(n.id) ?? 0;
    (rows[r] ??= []).push(n.id);
  }
  const groupOf = new Map(diagram.nodes.map((n) => [n.id, groupIndex.get(n.group ?? "") ?? 1e9]));
  const neighbours = new Map<string, string[]>(diagram.nodes.map((n) => [n.id, []]));
  for (const e of diagram.edges) {
    if (e.from === e.to) continue;
    neighbours.get(e.from)?.push(e.to);
    neighbours.get(e.to)?.push(e.from);
  }
  const position = new Map<string, number>();
  const index = () => rows.forEach((row) => row?.forEach((id, i) => position.set(id, row.length > 1 ? i / (row.length - 1) : 0.5)));
  index();
  const sweep = (r: number, toward: number) => {
    const row = rows[r];
    if (!row) return;
    const score = new Map(
      row.map((id) => {
        const near = (neighbours.get(id) ?? []).filter((m) => (rank.get(m) ?? 0) === toward);
        const mean = near.length ? near.reduce((s, m) => s + (position.get(m) ?? 0.5), 0) / near.length : position.get(id) ?? 0.5;
        return [id, mean];
      }),
    );
    row.sort((a, b) => (groupOf.get(a)! - groupOf.get(b)!) || (score.get(a)! - score.get(b)!));
    index();
  };
  for (let i = 0; i < SWEEPS; i++) {
    for (let r = 1; r < rows.length; r++) sweep(r, r - 1);
    for (let r = rows.length - 2; r >= 0; r--) sweep(r, r + 1);
  }
  return rows.map((row) => row ?? []);
}

export function layout(diagram: Diagram): Layout {
  const rank = ranks(diagram);
  const rows = order(diagram, rank);
  const horizontal = diagram.direction === "LR" || diagram.direction === "RL";
  const reversed = diagram.direction === "RL";
  const byId = new Map(diagram.nodes.map((n) => [n.id, n]));
  const size = (id: string) => ({ w: nodeWidth(byId.get(id)!.label), h: NODE_H });
  const along = (id: string) => (horizontal ? size(id).w : size(id).h);
  const across = (id: string) => (horizontal ? size(id).h : size(id).w);

  const spans = rows.map((row) => row.reduce((s, id) => s + across(id), 0) + Math.max(0, row.length - 1) * GAP_ACROSS);
  const total = Math.max(0, ...spans);
  const gap = diagram.edges.some((e) => e.label) ? GAP_LABELLED : GAP_ALONG;
  const depths = rows.map((row) => Math.max(0, ...row.map(along)));
  const starts: number[] = [];
  depths.reduce((pos, d, i) => ((starts[i] = pos), pos + d + gap), 0);
  const length = depths.length ? starts[depths.length - 1] + depths[depths.length - 1] : 0;

  const placed = new Map<string, Placed>();
  rows.forEach((row, r) => {
    let cursor = (total - spans[r]) / 2;
    for (const id of row) {
      const { w, h } = size(id);
      const a = reversed ? length - starts[r] - depths[r] + (depths[r] - along(id)) / 2 : starts[r] + (depths[r] - along(id)) / 2;
      placed.set(id, horizontal ? { id, x: a, y: cursor, w, h } : { id, x: cursor, y: a, w, h });
      cursor += across(id) + GAP_ACROSS;
    }
  });
  return horizontal ? { placed, width: length, height: total } : { placed, width: total, height: length };
}

export type EdgeShape = { path: string; mid: { x: number; y: number } };

export function edgeShape(from: Placed, to: Placed, direction: string): EdgeShape {
  const horizontal = direction === "LR" || direction === "RL";
  const sign = (a: number, b: number) => (b > a ? 1 : b < a ? -1 : 0);
  const cx = (p: Placed) => p.x + p.w / 2;
  const cy = (p: Placed) => p.y + p.h / 2;
  let [x1, y1, x2, y2] = [cx(from), cy(from), cx(to), cy(to)];
  if (horizontal) {
    const s = sign(x1, x2) || 1;
    x1 += (s * from.w) / 2;
    x2 -= (s * to.w) / 2;
    const k = Math.max(30, Math.abs(x2 - x1) * 0.5) * s;
    return { path: `M${x1} ${y1}C${x1 + k} ${y1} ${x2 - k} ${y2} ${x2} ${y2}`, mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 } };
  }
  const s = sign(y1, y2) || 1;
  y1 += (s * from.h) / 2;
  y2 -= (s * to.h) / 2;
  const k = Math.max(30, Math.abs(y2 - y1) * 0.5) * s;
  return { path: `M${x1} ${y1}C${x1} ${y1 + k} ${x2} ${y2 - k} ${x2} ${y2}`, mid: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 } };
}

export function crossings(diagram: Diagram, placed: Map<string, Placed>): number {
  const horizontal = diagram.direction === "LR" || diagram.direction === "RL";
  const rank = ranks(diagram);
  const key = (id: string) => (horizontal ? placed.get(id)!.y : placed.get(id)!.x);
  const edges = diagram.edges.filter((e) => e.from !== e.to && placed.has(e.from) && placed.has(e.to));
  let count = 0;
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const a = edges[i];
      const b = edges[j];
      if (rank.get(a.from) !== rank.get(b.from) || rank.get(a.to) !== rank.get(b.to)) continue;
      if ((key(a.from) - key(b.from)) * (key(a.to) - key(b.to)) < 0) count++;
    }
  }
  return count;
}
