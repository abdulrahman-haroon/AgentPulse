import { useEffect, useState } from "react";
import { sessionHistory, type Dashboard, type SessionRow } from "../api";
import { Graph } from "../components/Graph";

/** The last 30 days as a graph, with live states and sub-agents from the dashboard. */
export function GraphView({ data, onSession, onProject }: { data: Dashboard | null; onSession: (project: string, title: string) => void; onProject: (project: string) => void }) {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { sessionHistory().then(setRows).catch((e) => setError(String(e))); }, []);

  if (error) return <p className="callout callout-error" role="alert">Couldn't load the graph: {error}</p>;
  if (!rows) return <div className="loading"><span className="loading-bar" /></div>;

  const live = new Map(data?.sessions.map((s) => [s.id, s]));
  const sessions = rows
    .filter((r) => !r.marks.archived)
    .map((r) => ({ id: r.id, title: r.title, project: r.project, provider: r.provider, state: live.get(r.id)?.state, agents: live.get(r.id)?.agents }));

  if (sessions.length === 0) return <div className="empty"><h3>Nothing to draw yet</h3><p className="muted">Sessions appear once an agent has worked in a folder.</p></div>;

  return (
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
  );
}
