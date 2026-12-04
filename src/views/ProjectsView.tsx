import { useEffect, useState } from "react";
import { sessionHistory, type Dashboard, type SessionRow } from "../api";
import { money, since } from "../format";
import { ProviderTag } from "../components/Agents";
import { ProjectPage } from "./ProjectPage";

export function ProjectsView({ data, onOpen }: { data: Dashboard | null; onOpen: (project: string) => void }) {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  useEffect(() => { sessionHistory().then(setRows).catch((e) => setError(String(e))); }, []);

  if (selected) return <ProjectPage project={selected} sessions={data?.sessions.filter((s) => s.project === selected) ?? []} onBack={() => setSelected(null)} onSessions={() => onOpen(selected)} />;
  if (error) return <p className="callout callout-error" role="alert">Couldn't load projects: {error}</p>;
  if (!rows) return <div className="loading"><span className="loading-bar" /></div>;

  const projects = new Map<string, SessionRow[]>();
  for (const r of rows) projects.set(r.project, [...(projects.get(r.project) ?? []), r]);

  if (projects.size === 0) return <div className="empty"><h3>No projects yet</h3><p className="muted">They appear once an agent has worked in a folder.</p></div>;

  return (
    <ul className="projects">
      {[...projects].map(([name, list]) => {
        const live = data?.sessions.filter((s) => s.project === name && (s.state === "working" || s.state === "needs_you")) ?? [];
        const needs = live.some((s) => s.state === "needs_you");
        return (
          <li key={name}>
            <button className="project" onClick={() => setSelected(name)}>
              <span className="project-top">
                <span className="project-avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
                <span className="project-name">{name}</span>
                {live.length > 0 && (
                  <span className={`badge ${needs ? "badge-needs_you" : "badge-working"}`}>{needs ? "Needs you" : `${live.length} working`}</span>
                )}
              </span>
              <span className="project-line">{[...new Set(list.map((r) => r.provider))].map((p) => <ProviderTag key={p} provider={p} />)}</span>
              <span className="project-latest">{list[0].title}</span>
              <span className="project-line">
                {list.length} session{list.length === 1 ? "" : "s"} · {money(list.reduce((s, r) => s + r.cost, 0))} · active {since(list[0].last_active)} ago
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
