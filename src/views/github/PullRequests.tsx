import { useState } from "react";
import { isAi } from "../../githubStats";
import { PrRow, profileOf, type View } from "./shared";

const WHO = [["all", "All"], ["agents", "With agents"], ["human", "By you"], ["bot", "Bots"]] as const;
const STATES = [["all", "Any state"], ["open", "Open"], ["merged", "Merged"], ["closed", "Closed"]] as const;

export function PullRequests({ v }: { v: View }) {
  const [who, setWho] = useState<(typeof WHO)[number][0]>("all");
  const [state, setState] = useState<(typeof STATES)[number][0]>("all");
  const shown = v.prs
    .filter((p) => (who === "all" ? true : who === "agents" ? isAi(p) : p.origin === who))
    .filter((p) => state === "all" || p.state === state)
    .sort((a, b) => Date.parse(b.created) - Date.parse(a.created));
  return (
    <section className="card">
      <div className="gh-filters">
        <div className="filters" role="radiogroup" aria-label="Who made it">
          {WHO.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={who === id} className={`seg ${who === id ? "seg-on" : ""}`} onClick={() => setWho(id)}>{label}</button>)}
        </div>
        <div className="filters" role="radiogroup" aria-label="State">
          {STATES.map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={state === id} className={`seg ${state === id ? "seg-on" : ""}`} onClick={() => setState(id)}>{label}</button>)}
        </div>
        <span className="muted">{shown.length} pull request{shown.length === 1 ? "" : "s"}</span>
      </div>
      {shown.length === 0 ? <p className="muted">Nothing matches.</p> : (
        <ul className="gh-prs">{shown.slice(0, 150).map((p) => <PrRow key={`${p.repo}#${p.number}`} p={p} profile={profileOf(v.repos, p.repo)} />)}</ul>
      )}
      {shown.length > 150 && <p className="footnote">Showing the newest 150.</p>}
    </section>
  );
}
