import { useId, useRef, useState } from "react";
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
  const arrowId = useId();
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const { placed, width, height } = layout(diagram);
  const node = diagram.nodes.find((n) => n.id === selected);
  const connected = node ? diagram.edges.filter((e) => e.from === node.id || e.to === node.id) : [];
  const near = node ? new Set([node.id, ...connected.flatMap((e) => [e.from, e.to])]) : null;
  const label = (id: string) => diagram.nodes.find((n) => n.id === id)?.label ?? id;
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
    <div className="bp-interactive">
      <div className="bp-toolbar">
        <span className="muted">Select a component to explore its connections</span>
        <div className="graph-tools bp-tools" role="group" aria-label="Architecture zoom">
          <button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom((z) => Math.min(3, z + 0.5))}>+</button>
          <button type="button" onClick={() => { setZoom(1); viewport.current?.scrollTo(0, 0); }}>Fit</button>
        </div>
      </div>
      <div className="bp-viewport" ref={viewport} tabIndex={0} aria-label="Scrollable architecture diagram">
    <svg
      className="bp-diagram"
      role="group"
      aria-label={`Architecture diagram with ${diagram.nodes.length} components`}
      viewBox={`${-margin} ${-margin} ${width + margin * 2} ${height + margin * 2}`}
      style={{ width: `${zoom * 100}%` }}
      onPointerDown={(e) => {
        if (e.button !== 0 || !viewport.current) return;
        drag.current = { x: e.clientX, y: e.clientY, left: viewport.current.scrollLeft, top: viewport.current.scrollTop };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current || !viewport.current) return;
        viewport.current.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
        viewport.current.scrollTop = drag.current.top - (e.clientY - drag.current.y);
      }}
      onPointerUp={() => { drag.current = null; }}
      onPointerCancel={() => { drag.current = null; }}
    >
      <defs>
        <marker id={arrowId} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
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
          <g key={i} className={node && e.from !== node.id && e.to !== node.id ? "bp-dim" : ""}>
            <path className="bp-edge" d={path} markerEnd={`url(#${arrowId})`} />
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
          <g key={n.id} role="button" tabIndex={0} aria-label={`${n.label}${n.external ? ", external" : ""}`} aria-pressed={node?.id === n.id}
            className={`bp-selectable ${near && !near.has(n.id) ? "bp-dim" : ""} ${node?.id === n.id ? "bp-selected" : ""}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setSelected(node?.id === n.id ? null : n.id)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(node?.id === n.id ? null : n.id); } }}>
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
      </div>
      {node && (
        <div className="bp-inspector" aria-live="polite">
          <strong>{node.label}</strong><span className="muted">{node.external ? "External" : "Component"} · {connected.length} connection{connected.length === 1 ? "" : "s"}</span>
          {connected.length > 0 && <ul>{connected.map((e, i) => <li key={i}>{label(e.from)} → {label(e.to)}{e.label ? ` · ${e.label}` : ""}</li>)}</ul>}
        </div>
      )}
    </div>
  );
}
