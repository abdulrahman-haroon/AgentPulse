import { edgeShape, layout, type Diagram, type DiagramNode, type Placed } from "./blueprintLayout";

const PAD = 20;
const GROUP_PAD = 14;

function shapeOf(n: DiagramNode, p: Placed) {
  const className = n.external ? "bp-node bp-external" : n.shape === "store" ? "bp-node bp-store" : "bp-node";
  const rx = n.shape === "round" ? p.h / 2 : n.shape === "store" ? 6 : 10;
  return <rect className={className} x={p.x} y={p.y} width={p.w} height={p.h} rx={rx} />;
}

function clip(text: string, max: number) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function BlueprintDiagram({ diagram }: { diagram: Diagram }) {
  const { placed, width, height } = layout(diagram);
  const groups = diagram.groups
    .map((g) => {
      const members = diagram.nodes.filter((n) => n.group === g.id).map((n) => placed.get(n.id)!);
      if (members.length === 0) return null;
      const x1 = Math.min(...members.map((m) => m.x)) - GROUP_PAD;
      const y1 = Math.min(...members.map((m) => m.y)) - GROUP_PAD - 14;
      const x2 = Math.max(...members.map((m) => m.x + m.w)) + GROUP_PAD;
      const y2 = Math.max(...members.map((m) => m.y + m.h)) + GROUP_PAD;
      const clear = diagram.nodes.every((n) => {
        if (n.group === g.id) return true;
        const p = placed.get(n.id)!;
        return p.x + p.w < x1 || p.x > x2 || p.y + p.h < y1 || p.y > y2;
      });
      return { g, x1, y1, x2, y2, clear };
    })
    .filter((g) => g !== null);
  const margin = PAD + GROUP_PAD + 14;

  return (
    <svg
      className="bp-diagram"
      role="img"
      aria-label={`Architecture diagram with ${diagram.nodes.length} components`}
      viewBox={`${-margin} ${-margin} ${width + margin * 2} ${height + margin * 2}`}
    >
      <defs>
        <marker id="bp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
          <path d="M0 1L10 5L0 9z" className="bp-arrowhead" />
        </marker>
      </defs>
      {groups.filter((g) => g.clear).map(({ g, x1, y1, x2, y2 }) => (
        <g key={g.id}>
          <rect className="bp-group" x={x1} y={y1} width={x2 - x1} height={y2 - y1} rx={14} />
          <text className="bp-group-title" x={x1 + 12} y={y1 + 16}>{clip(g.title, 32)}</text>
        </g>
      ))}
      {diagram.edges.map((e, i) => {
        const a = placed.get(e.from);
        const b = placed.get(e.to);
        if (!a || !b || e.from === e.to) return null;
        const { path, mid } = edgeShape(a, b, diagram.direction);
        return (
          <g key={i}>
            <path className="bp-edge" d={path} markerEnd="url(#bp-arrow)" />
            {e.label && (
              <text className="bp-edge-label" x={mid.x} y={mid.y} textAnchor="middle" dominantBaseline="middle">
                <tspan className="bp-edge-halo">{clip(e.label, 24)}</tspan>
              </text>
            )}
          </g>
        );
      })}
      {diagram.nodes.map((n) => {
        const p = placed.get(n.id)!;
        return (
          <g key={n.id}>
            {shapeOf(n, p)}
            <text className="bp-label" x={p.x + p.w / 2} y={p.y + p.h / 2} textAnchor="middle" dominantBaseline="central">
              {clip(n.label, Math.floor((p.w - 20) / 7.4))}
            </text>
            {n.group && !groups.find((g) => g.g.id === n.group)?.clear && (
              <text className="bp-group-title" x={p.x + 4} y={p.y - 5}>{clip(diagram.groups.find((g) => g.id === n.group)?.title ?? "", 18)}</text>
            )}
            <title>{n.label}{n.external ? " (outside this repo)" : ""}</title>
          </g>
        );
      })}
    </svg>
  );
}
