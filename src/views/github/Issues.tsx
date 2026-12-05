import { useState } from "react";
import { SearchIcon } from "../../components/Icons";
import { openGithub } from "../../api";
import { duration } from "../../format";
import { issueStats, within } from "../../githubStats";
import { profileOf, Repo, type View } from "./shared";

const STATES = [["all", "All"], ["open", "Open"], ["closed", "Closed"]] as const;

export function Issues({ v }: { v: View }) {
  const [state, setState] = useState<(typeof STATES)[number][0]>("all");
  const [text, setText] = useState("");
  const all = within(v.repos.flatMap((r) => r.issues.map((i) => ({ ...i, repo: r.repo }))), v.range, v.now);
  const stats = issueStats(all);
  const shown = all.filter((i) => state === "all" || i.state === state).filter((i) => !text.trim() || `${i.title} ${i.author} ${i.repo} #${i.number}`.toLowerCase().includes(text.trim().toLowerCase())).sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
  return (
    <>
      <section className="stats stats-3">
        <div className="stat"><span className="stat-label">Opened</span><span className="stat-value">{stats.opened}</span><span className="stat-note">in this period</span></div>
        <div className="stat"><span className="stat-label">Closed</span><span className="stat-value">{stats.closed}</span><span className="stat-note">{stats.open} still open</span></div>
        <div className="stat"><span className="stat-label">Median time to close</span><span className="stat-value">{stats.daysToClose === null ? "—" : duration(stats.daysToClose * 86_400_000)}</span><span className="stat-note">closed issues only</span></div>
      </section>
      <section className="card">
        <div className="gh-filters">
          <label className="search gh-search"><SearchIcon size={15} /><input type="search" placeholder="Search title, author, repository" aria-label="Search issues" value={text} onChange={(e) => setText(e.target.value)} /></label>
          <div className="filters" role="radiogroup" aria-label="State">
            {STATES.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={state === id} className={`seg ${state === id ? "seg-on" : ""}`} onClick={() => setState(id)}>{label}</button>)}
          </div>
          <span className="muted">{shown.length} issue{shown.length === 1 ? "" : "s"}</span>
        </div>
        {shown.length === 0 ? <p className="muted">Nothing matches.</p> : (
          <ul className="gh-prs">
            {shown.slice(0, 150).map((i) => (
              <li key={`${i.repo}#${i.number}`}>
                <button type="button" className="gh-pr-btn" onClick={() => openGithub(`https://github.com/${i.repo}/issues/${i.number}`).catch(() => {})} aria-label={`Open issue ${i.number} on GitHub`}>
                <div className="gh-pr-main">
                  <span className="gh-pr-title"><span className="gh-num">#{i.number}</span> {i.title}</span>
                  <span className="gh-pr-meta"><Repo name={i.repo} profile={profileOf(v.repos, i.repo)} /><span>by {i.author}</span><span>{duration(Date.now() - Date.parse(i.created))} ago</span>{i.closed && <span>closed after {duration(Date.parse(i.closed) - Date.parse(i.created))}</span>}</span>
                </div>
                <span className={`badge gh-state-${i.state === "open" ? "open" : "closed"}`}>{i.state}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
