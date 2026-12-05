import { useState } from "react";
import { SearchIcon } from "../../components/Icons";
import { duration } from "../../format";
import { isAi, within, type Repo as RepoData } from "../../githubStats";
import { Repo, type View } from "./shared";

const STATUS = [["all", "All"], ["with", "With PRs"], ["none", "No PRs"], ["bad", "Unreadable"]] as const;

export function Repositories({ v, all, onOpen }: { v: View; all: RepoData[]; onOpen: (repo: string) => void }) {
  const [status, setStatus] = useState<(typeof STATUS)[number][0]>("all");
  const [text, setText] = useState("");
  const rows = all
    .map((r) => {
      const list = v.prs.filter((p) => p.repo === r.repo);
      return { r, count: list.length, share: list.length ? (list.filter(isAi).length / list.length) * 100 : 0 };
    })
    .filter(({ r, count }) => (status === "all" ? true : status === "bad" ? !!r.error : status === "with" ? !r.error && count > 0 : !r.error && count === 0))
    .filter(({ r }) => !text.trim() || `${r.repo} ${r.profile ?? ""} ${r.account ?? ""}`.toLowerCase().includes(text.trim().toLowerCase()))
    .sort((a, b) => Number(!!a.r.error) - Number(!!b.r.error) || b.count - a.count || a.r.repo.localeCompare(b.r.repo));
  const unreadable = all.filter((r) => r.error).length;
  return (
    <section className="card">
      <div className="gh-filters">
        <label className="search gh-search"><SearchIcon size={15} /><input type="search" placeholder="Search repositories or profiles" aria-label="Search repositories" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <div className="filters" role="radiogroup" aria-label="Status">
          {STATUS.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={status === id} className={`seg ${status === id ? "seg-on" : ""}`} onClick={() => setStatus(id)}>{label}</button>)}
        </div>
        <span className="muted">{all.length - unreadable} readable{unreadable > 0 ? ` · ${unreadable} unreadable` : ""}</span>
      </div>
      {rows.length === 0 ? <p className="muted">Nothing matches.</p> : (
        <table className="bp-table gh-table">
          <thead><tr><th>Repository</th><th>Read as</th><th>PRs</th><th>With agents</th><th>Issues</th><th>Newest PR</th></tr></thead>
          <tbody>
            {rows.map(({ r, count, share }) => (
              <tr key={r.repo} className={`${r.error ? "gh-row-bad" : "gh-row-link"}`} onClick={r.error ? undefined : () => onOpen(r.repo)} title={r.error ? undefined : "Show its pull requests"}>
                <td><Repo name={r.repo} profile={r.profile} /></td>
                <td>{r.error ? <span className="gh-bad">{r.error}</span> : <>{r.account ?? "default account"}{r.note && <span className="gh-note">{r.note}</span>}</>}</td>
                <td>{r.error ? "—" : count}</td>
                <td>{r.error || !count ? "—" : `${Math.round(share)}%`}</td>
                <td>{r.error ? "—" : within(r.issues, v.range, v.now).length}</td>
                <td>{r.error ? "—" : count ? "in this period" : r.last_pr ? `${duration(v.now - Date.parse(r.last_pr))} ago` : "never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
