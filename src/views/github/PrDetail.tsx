import { openGithub } from "../../api";
import { duration } from "../../format";
import { isAi, type Classified } from "../../githubStats";
import { AgentTag, Repo, why } from "./shared";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function PrDetail({ pr, profile, account, onBack, backLabel }: { pr: Classified; profile?: string | null; account?: string | null; onBack: () => void; backLabel: string }) {
  const url = pr.url || `https://github.com/${pr.repo}/pull/${pr.number}`;
  const open = (u: string) => openGithub(u).catch(() => {});
  const end = pr.merged ?? pr.closed;
  const ai = isAi(pr);
  return (
    <div className="gh-detail">
      <button type="button" className="back-link" onClick={onBack}>← {backLabel}</button>
      <header className="card gh-detail-head">
        <div className="gh-detail-title">
          <span className="gh-num">#{pr.number}</span>
          <h2>{pr.title}</h2>
          <span className={`badge gh-state-${pr.state}`}>{pr.draft ? "draft" : pr.state}</span>
        </div>
        <div className="gh-pr-meta"><Repo name={pr.repo} profile={profile} />{account && <span>read as {account}</span>}</div>
        <div className="composer-buttons">
          <button type="button" className="primary" onClick={() => open(url)}>Open on GitHub</button>
          <button type="button" className="ghost" onClick={() => open(`${url}/files`)}>View the changes</button>
          <button type="button" className="ghost" onClick={() => open(`https://github.com/${pr.repo}`)}>Open the repository</button>
        </div>
      </header>

      <div className="two-col">
        <section className="card">
          <h3 className="card-title">Details</h3>
          <dl className="gh-facts-grid">
            <div><dt>Author</dt><dd>{pr.author || "unknown"}{pr.bot ? " (bot)" : ""}</dd></div>
            <div><dt>Branch</dt><dd><code>{pr.head || "unknown"}</code></dd></div>
            <div><dt>Opened</dt><dd>{when(pr.created)}</dd></div>
            <div><dt>{pr.state === "merged" ? "Merged" : pr.state === "closed" ? "Closed" : "Status"}</dt><dd>{end ? `${when(end)} · after ${duration(Date.parse(end) - Date.parse(pr.created))}` : "still open"}</dd></div>
          </dl>
        </section>
        <section className="card">
          <h3 className="card-title">Size of the change</h3>
          <div className="gh-size">
            <span className="gh-add">+{pr.additions.toLocaleString()}</span>
            <span className="gh-del">−{pr.deletions.toLocaleString()}</span>
            <span className="muted">{pr.files.toLocaleString()} file{pr.files === 1 ? "" : "s"}</span>
          </div>
          <p className="footnote">Open “View the changes” to read the diff on GitHub.</p>
        </section>
      </div>

      <section className="card">
        <h3 className="card-title">Was an agent involved?</h3>
        {ai ? (
          <p className="gh-why">
            <AgentTag by={pr.by} /> <span className={`gh-sure gh-sure-${pr.origin}`}>{pr.origin === "marked" ? "Confirmed" : "Likely"}</span> {why(pr)}.
            {pr.origin === "likely" && " No agent left a mark on it, but it was opened while a session was running in this project."}
          </p>
        ) : (
          <p className="muted">{pr.origin === "bot" ? "Opened by a bot account." : "No sign of an agent, and none of your agent sessions in this project were running when it was opened."}</p>
        )}
      </section>
    </div>
  );
}
