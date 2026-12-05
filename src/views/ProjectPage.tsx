import { useCallback, useEffect, useState } from "react";
import { projectBlueprint, type Dashboard, type ProjectBlueprint, type SessionRow } from "../api";
import { RepoAgents } from "../components/RepoAgents";
import { BlueprintDiagram } from "../components/BlueprintDiagram";
import { MapRepo } from "../components/MapRepo";
import { Graph } from "../components/Graph";
import { useGraphSessions } from "../useGraphSessions";
import { Avatar } from "./ProjectsView";
import { money, since, tokens } from "../format";
import { ProviderTag } from "../components/Agents";
import { SessionsView } from "./SessionsView";

type Tab = "overview" | "graph" | "sessions";
const TABS: [Tab, string][] = [["overview", "Overview"], ["graph", "Graph"], ["sessions", "Sessions"]];

function GraphTab({ project, data, onOpenSession }: { project: string; data: Dashboard | null; onOpenSession: (id: string) => void }) {
  const { sessions, error } = useGraphSessions(data, project);
  if (error) return <p className="callout callout-error" role="alert">Couldn't load the graph: {error}</p>;
  if (!sessions) return <div className="loading"><span className="loading-bar" /></div>;
  if (sessions.length === 0) return <div className="empty"><h3>No sessions yet</h3><p className="muted">Sessions and sub-agents of this project appear here.</p></div>;
  return (
    <div className="graph-page card graph-tab">
      <Graph sessions={sessions} onSession={onOpenSession} />
    </div>
  );
}

export function ProjectPage({ project, data, list, onBack, onOpenSession }: { project: string; data: Dashboard | null; list: SessionRow[]; onBack: () => void; onOpenSession: (id: string) => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  const [bp, setBp] = useState<ProjectBlueprint | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sessions = data?.sessions.filter((s) => s.project === project) ?? [];
  const working = sessions.filter((s) => s.state === "working").length;
  const needs = sessions.filter((s) => s.state === "needs_you").length;

  const load = useCallback(() => {
    projectBlueprint(project).then((b) => { setBp(b); setError(null); }).catch((e) => setError(String(e)));
  }, [project]);
  useEffect(() => {
    setBp(null);
    load();
  }, [load]);
  const mapping = !!bp?.mapping;
  useEffect(() => {
    if (!mapping) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [mapping, load]);

  return (
    <div className="project-page">
      <button type="button" className="back-link" onClick={onBack}>← All projects</button>
      <header className="project-hero card">
        <div className="project-hero-top">
          <Avatar name={project} size={40} />
          <div className="project-hero-name">
            <div className="project-hero-heading">
              <h2 className="project-title">{project}</h2>
              <span className="project-line">{[...new Set(list.map((r) => r.provider))].map((p) => <ProviderTag key={p} provider={p} />)}</span>
              <span className="project-chips">
                {needs > 0 && <span className="badge badge-needs_you">{needs} needs you</span>}
                {working > 0 && <span className="badge badge-working">{working} working</span>}
              </span>
            </div>
            {list.length > 0 && (
              <dl className="project-facts">
                <div><dt>Sessions</dt><dd>{list.length}</dd></div>
                <div><dt>Spent</dt><dd>{money(list.reduce((s, r) => s + r.cost, 0))}</dd></div>
                <div><dt>Tokens</dt><dd>{tokens(list.reduce((s, r) => s + r.tokens, 0))}</dd></div>
                <div><dt>Last active</dt><dd>{since(list[0].last_active)} ago</dd></div>
              </dl>
            )}
          </div>
        </div>
      </header>
      <div className="tabs" role="tablist" aria-label="Project sections">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} className={`tab ${tab === id ? "tab-on" : ""}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {tab === "graph" && <GraphTab project={project} data={data} onOpenSession={onOpenSession} />}
      {tab === "sessions" && <SessionsView initialProject={project} initialQuery="" onOpen={onOpenSession} />}
      {tab === "overview" && (
        <>
          <RepoAgents sessions={sessions} />
          {error && <p className="callout callout-error" role="alert">Couldn't read the blueprint: {error}</p>}
          {!bp && !error && <div className="loading"><span className="loading-bar" /></div>}
          {bp && !bp.folder_found && <div className="empty"><h3>Folder not found</h3><p className="muted">This project's folder is no longer on this computer.</p></div>}
          {bp && bp.folder_found && !bp.has_blueprint && (
            <>
              <MapRepo project={project} mapping={mapping} onChanged={load} sessions={sessions} />
              {bp.sketch && (
                <section className="card">
                  <h3 className="card-title">Rough sketch</h3>
                  <p className="muted">A guess from file names ({bp.detected.join(", ")}), not the real design.</p>
                  <BlueprintDiagram key={`${project}-sketch`} diagram={bp.sketch} />
                </section>
              )}
            </>
          )}
          {bp?.diagram && <section className="card"><h3 className="card-title">Architecture</h3><BlueprintDiagram key={project} diagram={bp.diagram} /></section>}
          {bp?.diagram_error && <p className="callout callout-error">The diagram could not be drawn: {bp.diagram_error}.</p>}
          {bp && bp.stack.length > 0 && (
            <section className="card">
              <h3 className="card-title">Stack</h3>
              <table className="bp-table">
                <thead><tr><th>Tool</th><th>Version</th><th>Why</th><th>Checked</th></tr></thead>
                <tbody>
                  {bp.stack.map((r, i) => (
                    <tr key={i}>
                      <td>{r.tool}</td>
                      <td>{r.version}</td>
                      <td>{r.why}</td>
                      <td>{r.date || "unverified"}{r.source && <span className="muted"> · {r.source}</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          {bp && bp.decisions.length > 0 && (
            <section className="card">
              <h3 className="card-title">Decisions</h3>
              <ul className="bp-decisions">
                {bp.decisions.map((d) => (
                  <li key={d.file}><strong>ADR-{String(d.number).padStart(3, "0")}</strong> {d.title} <span className="muted">{[d.status, d.date].filter(Boolean).join(" · ")}</span></li>
                ))}
              </ul>
            </section>
          )}
          {bp && bp.has_blueprint && mapping && <MapRepo project={project} mapping={mapping} onChanged={load} sessions={sessions} />}
        </>
      )}
    </div>
  );
}
