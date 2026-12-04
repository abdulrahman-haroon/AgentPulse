import { useEffect, useState } from "react";
import { projectBlueprint, type ProjectBlueprint, type Session } from "../api";
import { RepoAgents } from "../components/RepoAgents";
import { BlueprintDiagram } from "../components/BlueprintDiagram";
import { MapRepo } from "../components/MapRepo";

export function ProjectPage({ project, sessions, onBack, onSessions }: { project: string; sessions: Session[]; onBack: () => void; onSessions: () => void }) {
  const [bp, setBp] = useState<ProjectBlueprint | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setBp(null);
    projectBlueprint(project).then(setBp).catch((e) => setError(String(e)));
  }, [project]);

  return (
    <div className="project-page">
      <div className="card-head">
        <h2 className="project-title">{project}</h2>
        <span className="composer-buttons">
          <button className="ghost" onClick={onBack}>All projects</button>
          <button className="primary" onClick={onSessions}>Sessions</button>
        </span>
      </div>
      <RepoAgents sessions={sessions} />
      {error && <p className="callout callout-error" role="alert">Couldn't read the blueprint: {error}</p>}
      {!bp && !error && <div className="loading"><span className="loading-bar" /></div>}
      {bp && !bp.folder_found && <div className="empty"><h3>Folder not found</h3><p className="muted">This project's folder is no longer on this computer.</p></div>}
      {bp && bp.folder_found && !bp.has_blueprint && (
        <>
          {bp.sketch && (
            <section className="card">
              <h3 className="card-title">Rough sketch</h3>
              <p className="muted">A guess from file names ({bp.detected.join(", ")}), not the real design.</p>
              <BlueprintDiagram diagram={bp.sketch} />
            </section>
          )}
          <MapRepo project={project} />
        </>
      )}
      {bp?.diagram && <section className="card"><h3 className="card-title">Architecture</h3><BlueprintDiagram diagram={bp.diagram} /></section>}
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
    </div>
  );
}
