import { layout, NODE_H, NODE_W, type Diagram, type DiagramNode } from "./blueprintLayout";

const PAD = 16;

function shapeOf(n: DiagramNode, x: number, y: number) {
  const common = { className: n.external ? "bp-node bp-external" : "bp-node" };
  if (n.shape === "round") return <rect {...common} x={x} y={y} width={NODE_W} height={NODE_H} rx={NODE_H / 2} />;
  if (n.shape === "store") return <rect {...common} x={x} y={y} width={NODE_W} height={NODE_H} rx={6} strokeDasharray="2 0" />;
  return <rect {...common} x={x} y={y} width={NODE_W} height={NODE_H} rx={8} />;
}

function clip(text: string) {
  return text.length > 22 ? `${text.slice(0, 21)}…` : text;
}

export function BlueprintDiagram({ diagram }: { diagram: Diagram }) {
  const { placed, width, height } = layout(diagram);
  const groups = diagram.groups
    .map((g) => {
      const members = diagram.nodes.filter((n) => n.group === g.id).map((n) => placed.get(n.id)!);
      if (members.length === 0) return null;
      const x1 = Math.min(...members.map((m) => m.x)) - 10;
      const y1 = Math.min(...members.map((m) => m.y)) - 24;
      const x2 = Math.max(...members.map((m) => m.x)) + NODE_W + 10;
      const y2 = Math.max(...members.map((m) => m.y)) + NODE_H + 10;
      return { g, x1, y1, x2, y2 };
    })
    .filter((g) => g !== null);

  return (
    <svg
      className="bp-diagram"
      role="img"
      aria-label={`Architecture diagram with ${diagram.nodes.length} components`}
      viewBox={`${-PAD - 10} ${-PAD - 24} ${width + PAD * 2 + 20} ${height + PAD * 2 + 34}`}
    >
      <defs>
        <marker id="bp-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" className="bp-arrowhead" />
        </marker>
      </defs>
      {groups.map(({ g, x1, y1, x2, y2 }) => (
        <g key={g.id}>
          <rect className="bp-group" x={x1} y={y1} width={x2 - x1} height={y2 - y1} rx={10} />
          <text className="bp-group-title" x={x1 + 8} y={y1 + 14}>{clip(g.title)}</text>
        </g>
      ))}
      {diagram.edges.map((e, i) => {
        const a = placed.get(e.from);
        const b = placed.get(e.to);
        if (!a || !b) return null;
        const [ax, ay, bx, by] = [a.x + NODE_W / 2, a.y + NODE_H / 2, b.x + NODE_W / 2, b.y + NODE_H / 2];
        return (
          <g key={i}>
            <line className="bp-edge" x1={ax} y1={ay} x2={bx} y2={by} markerEnd="url(#bp-arrow)" />
            {e.label && <text className="bp-edge-label" x={(ax + bx) / 2} y={(ay + by) / 2 - 4} textAnchor="middle">{clip(e.label)}</text>}
          </g>
        );
      })}
      {diagram.nodes.map((n) => {
        const p = placed.get(n.id)!;
        return (
          <g key={n.id}>
            {shapeOf(n, p.x, p.y)}
            <text className="bp-label" x={p.x + NODE_W / 2} y={p.y + NODE_H / 2 + 4} textAnchor="middle">{clip(n.label)}</text>
            <title>{n.label}{n.external ? " (outside this repo)" : ""}</title>
          </g>
        );
      })}
    </svg>
  );
}
