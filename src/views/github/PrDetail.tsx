import { useState } from "react";
import { githubPullPreview, openGithub, type GithubPreviewFile } from "../../api";
import { duration } from "../../format";
import { isAi, type Classified } from "../../githubStats";
import { ChevronIcon, ExternalIcon, FolderIcon, PrIcon, RefreshIcon, SpinIcon } from "../../components/Icons";
import { AgentTag, Repo, why } from "./shared";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function PrDetail({ pr, profile, account, onBack, backLabel }: { pr: Classified; profile?: string | null; account?: string | null; onBack: () => void; backLabel: string }) {
  const [files, setFiles] = useState<GithubPreviewFile[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const url = pr.url || `https://github.com/${pr.repo}/pull/${pr.number}`;
  const open = (u: string) => { setOpenError(null); openGithub(u).catch((e) => setOpenError(String(e))); };
  const end = pr.merged ?? pr.closed;
  const ai = isAi(pr);
  const preview = async () => {
    setLoading(true);
    setError(null);
    try {
      setFiles(await githubPullPreview(pr.repo, pr.number));
    } catch (e) {
      setFiles(null);
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };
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
          <button type="button" className="primary" disabled={loading} onClick={preview}>{loading ? <SpinIcon /> : files ? <RefreshIcon size={14} /> : <PrIcon />} {loading ? "Loading changes…" : files ? "Refresh preview" : "Preview changes"}</button>
          <button type="button" className="ghost" onClick={() => open(url)}><ExternalIcon /> Open pull request</button>
          <button type="button" className="ghost" onClick={() => open(`https://github.com/${pr.repo}`)}><FolderIcon size={14} /> Repository</button>
        </div>
      </header>

      {error && <p className="callout callout-error" role="alert">Couldn't load changes: {error}</p>}
      {openError && <p className="callout callout-error" role="alert">Couldn't open GitHub: {openError}</p>}
      {files && (
        <section className="card gh-preview">
          <div className="card-head">
            <h3 className="card-title">Changed files</h3>
            <span className="muted small-inline">Showing up to 30 files · snippets may be incomplete</span>
          </div>
          {files.length === 0 ? <p className="muted">No changed files were returned by GitHub.</p> : files.map((file, i) => (
            <details className="gh-preview-file" key={`${file.filename}-${i}`}>
              <summary><ChevronIcon size={14} /><span className="gh-preview-name">{file.filename}</span><span className="muted">{file.status}</span><span className="gh-add">+{file.additions}</span><span className="gh-del">−{file.deletions}</span></summary>
              {file.patch === null ? <p className="muted gh-preview-message">GitHub didn't provide a text diff for this file.</p> : (
                <>
                  <pre className="gh-preview-diff"><code>{file.patch.split("\n").map((line, n) => <span key={n} className={line.startsWith("+") ? "gh-diff-add" : line.startsWith("-") ? "gh-diff-del" : ""}>{line || " "}</span>)}</code></pre>
                  {file.truncated && <p className="muted gh-preview-message">Snippet shortened. Open the changes on GitHub for the full diff.</p>}
                </>
              )}
            </details>
          ))}
          <p className="footnote">Fetched on request using the account that read this repository. Open GitHub for the complete changes.</p>
        </section>
      )}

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
          <p className="footnote">Open the pull request on GitHub to see its complete diff.</p>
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
