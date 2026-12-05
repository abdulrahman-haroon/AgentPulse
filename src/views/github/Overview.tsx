import { byAgent, cohort, isAi, issueStats, within, type Classified } from "../../githubStats";
import { duration } from "../../format";
import { AgentTag, hours, pct, PrRow, profileOf, type View } from "./shared";
import { WeeklyChart } from "./WeeklyChart";

function Compare({ label, ai, human, format, better }: { label: string; ai: number | null; human: number | null; format: (v: number | null) => string; better: "high" | "low" }) {
  const top = Math.max(ai ?? 0, human ?? 0, 0.0001);
  const win = ai !== null && human !== null && ai !== human ? ((ai > human) === (better === "high") ? "ai" : "human") : null;
  return (
    <div className="gh-compare">
      <span className="stat-label">{label}</span>
      {([["Agents", ai, "ai"], ["Other", human, "human"]] as const).map(([who, v, key]) => (
        <div key={key} className="gh-bar-row">
          <span className="gh-who">{who}</span>
          <span className="gh-track"><span className={`gh-fill gh-fill-${key}`} style={{ width: `${v === null ? 0 : Math.max(3, (v / top) * 100)}%` }} /></span>
          <strong className={win === key ? "gh-win" : ""}>{format(v)}</strong>
        </div>
      ))}
    </div>
  );
}

export function Overview({ v, onOpen }: { v: View; onOpen: (p: Classified) => void }) {
  const ai = v.prs.filter(isAi);
  const aiC = cohort(ai);
  const humanC = cohort(v.prs.filter((p) => p.origin === "human"));
  const everyone = cohort(v.prs);
  const marked = ai.filter((p) => p.origin === "marked").length;
  const issues = issueStats(within(v.repos.flatMap((r) => r.issues), v.range, v.now));
  const agents = byAgent(v.prs);
  const weeks = v.range <= 30 ? 5 : v.range <= 90 ? 13 : 26;
  return (
    <>
      <section className="stats">
        <div className="stat"><span className="stat-label">Pull requests</span><span className="stat-value">{v.prs.length}</span><span className="stat-note">{everyone.merged} merged · {everyone.closed} closed · {everyone.open} open</span></div>
        <div className="stat"><span className="stat-label">Made with agents</span><span className="stat-value">{v.prs.length ? Math.round((ai.length / v.prs.length) * 100) : 0}%</span><span className="stat-note">{ai.length} PRs · {marked} confirmed · {ai.length - marked} likely</span></div>
        <div className="stat"><span className="stat-label">Issues opened</span><span className="stat-value">{issues.opened}</span><span className="stat-note">{issues.closed} closed · {issues.open} open</span></div>
        <div className="stat"><span className="stat-label">Issue close time</span><span className="stat-value">{issues.daysToClose === null ? "—" : duration(issues.daysToClose * 86_400_000)}</span><span className="stat-note">median</span></div>
      </section>

      <section className="card">
        <h2 className="card-title">Pull requests per week</h2>
        <WeeklyChart prs={v.prs} weeks={weeks} now={v.now} />
      </section>

      <div className="two-col">
        <section className="card">
          <h2 className="card-title">Agent involvement and other PRs</h2>
          <Compare label="Merge rate" ai={aiC.mergeRate} human={humanC.mergeRate} format={pct} better="high" />
          <Compare label="Median time to merge" ai={aiC.hoursToMerge} human={humanC.hoursToMerge} format={hours} better="low" />
          <Compare label="Median size (lines changed)" ai={aiC.lines} human={humanC.lines} format={(x) => (x === null ? "—" : Math.round(x).toLocaleString())} better="low" />
          <p className="footnote">Merge rate counts finished PRs only (merged or closed unmerged). Medians, not averages, so one huge PR can't skew them.</p>
        </section>
        <section className="card">
          <h2 className="card-title">By agent</h2>
          {agents.length === 0 ? <p className="muted">No pull requests made with agents in this period.</p> : (
            <table className="bp-table">
              <thead><tr><th>Agent</th><th>PRs</th><th>Merged</th><th>Merge rate</th><th>Median time</th></tr></thead>
              <tbody>{agents.map((a) => <tr key={a.agent}><td><AgentTag by={a.agent} /></td><td>{a.count}</td><td>{a.merged}</td><td>{pct(a.mergeRate)}</td><td>{hours(a.hoursToMerge)}</td></tr>)}</tbody>
            </table>
          )}
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Recent pull requests made with agents</h2>
        {ai.length === 0 ? <p className="muted">None in this period.</p> : (
          <ul className="gh-prs">
            {[...ai].sort((a, b) => Date.parse(b.created) - Date.parse(a.created)).slice(0, 6).map((p) => <PrRow key={`${p.repo}#${p.number}`} p={p} profile={profileOf(v.repos, p.repo)} onOpen={onOpen} />)}
          </ul>
        )}
      </section>

      <p className="footnote">
        <strong>Confirmed</strong> PRs carry a sign of an agent: its bot account, a <code>claude/</code>, <code>codex/</code> or <code>copilot/</code> branch, a footer or co-author line, or a label.
        <strong> Likely</strong> PRs have no sign but were opened while one of your agent sessions in that project was running, so they are a guess, not proof. Other PRs can be from any author, not just you. Bot PRs are kept out of the comparison. Results cover discovered repositories and are capped at 100 PRs and 100 issues per repository; commit attribution is checked only for the newest 20 PRs. This measures involvement, not quality.
      </p>
    </>
  );
}
