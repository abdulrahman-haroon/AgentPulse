import { useState } from "react";
import type { Dashboard } from "../api";
import { Graph } from "../components/Graph";
import { useGraphSessions } from "../useGraphSessions";

export function GraphView({ data, onSession, onProject }: { data: Dashboard | null; onSession: (project: string, title: string) => void; onProject: (project: string) => void }) {
  const [focus, setFocus] = useState<string | null>(null);
  const { rows, sessions, error } = useGraphSessions(data, focus ?? undefined);
  const all = useGraphSessions(data);

  if (error) return <p className="callout callout-error" role="alert">Couldn't load the graph: {error}</p>;
  if (!rows || !sessions || !all.sessions) return <div className="loading"><span className="loading-bar" /></div>;
  if (all.sessions.length === 0) return <div className="empty"><h3>Nothing to draw yet</h3><p className="muted">Sessions appear once an agent has worked in a folder.</p></div>;

  const projects = [...new Set(all.sessions.map((s) => s.project || "unknown project"))];

  return (
    <div className="graph-view">
      <div className="graph-bar">
        <select className="mute" aria-label="Project" value={focus ?? ""} onChange={(e) => setFocus(e.target.value || null)}>
          <option value="">All projects</option>
          {projects.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <span className="muted">{focus ? `${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}` : `${projects.length} ${projects.length === 1 ? "project" : "projects"} · ${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}`}. Scroll to zoom, drag to move, click a node to open it.</span>
      </div>
      <div className="graph-page card">
        <Graph
          sessions={sessions}
          onProject={onProject}
          onSession={(id) => {
            const r = rows.find((x) => x.id === id);
            if (r) onSession(r.project, r.title);
          }}
        />
      </div>
    </div>
  );
}
