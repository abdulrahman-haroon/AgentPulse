import { useCallback, useEffect, useMemo, useState } from "react";
import { getSettings, githubConnect, githubStats, saveSettings, type GithubStats } from "../api";
import { byAgent, classify, cohort, isAi, issueStats, weekly, within, type Classified } from "../githubStats";
import { useSessionRows } from "../useSessionRows";
import { ProviderTag } from "../components/Agents";
import { SearchSelect } from "../components/SearchSelect";
import { AlertIcon, CheckIcon, PrIcon } from "../components/Icons";
import { duration, since } from "../format";
import type { Provider } from "../api";

const RANGES = [30, 90] as const;
const hours = (h: number | null) => (h === null ? "—" : duration(h * 3_600_000));
const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v)}%`);

const AGENT_NAME: Record<string, string> = { claude: "Claude", codex: "Codex", copilot: "Copilot" };

function why(p: Classified) {
  const agent = AGENT_NAME[p.by ?? ""] ?? "an agent";
  if (p.origin === "likely") return `Opened while a ${agent} session was running in this project`;
  switch (p.signal) {
    case "author": return `Opened by ${agent}'s own GitHub account`;
    case "branch": return `Branch is named ${p.head}`;
    case "footer": return `Description says it was generated with ${agent}`;
    case "co-author": return `A commit credits ${agent} as co-author`;
    case "label": return `Labeled “${p.by}”`;
    default: return "";
  }
}

function Repo({ name, profile }: { name: string; profile?: string | null }) {
  const [owner, repo] = name.split("/");
  return (
    <span className="gh-repo-name" title={name}>
      <span className="gh-repo-text"><span className="gh-owner">{owner}/</span>{repo}</span>
      {profile && <span className="gh-profile" title="The SSH profile this project is cloned through">{profile}</span>}
    </span>
  );
}

function Consent({ onEnable, busy }: { onEnable: () => void; busy: boolean }) {
  return (
    <section className="card gh-intro">
      <span className="gh-intro-icon"><PrIcon size={26} /></span>
      <h2 className="card-title">See what your agents ship to GitHub</h2>
      <p className="muted">
        Pull requests and issues for the repositories behind your projects, and how many of those pull requests your agents made, how often they get merged, and how long that takes.
      </p>
      <ul className="gh-facts">
        <li><CheckIcon /><span>Read-only. It runs <code>gh pr list</code> and <code>gh issue list</code> with your own GitHub sign-in; Jharoka never sees your token.</span></li>
        <li><CheckIcon /><span>Only repositories found in your projects' <code>.git/config</code>, only the last 90 days, refreshed at most every 10 minutes.</span></li>
        <li><CheckIcon /><span>Nothing leaves this computer except those GitHub requests. Turn it off in Settings at any time.</span></li>
        <li><CheckIcon /><span>Repositories that belong to another GitHub account you are signed in with are skipped unless you allow that later, with one click.</span></li>
      </ul>
      <div className="composer-buttons">
        <button type="button" className="primary" disabled={busy} onClick={onEnable}>Turn on GitHub stats</button>
      </div>
    </section>
  );
}

function Compare({ label, ai, human, format, better }: { label: string; ai: number | null; human: number | null; format: (v: number | null) => string; better: "high" | "low" }) {
  const top = Math.max(ai ?? 0, human ?? 0, 0.0001);
  const win = ai !== null && human !== null && ai !== human ? ((ai > human) === (better === "high") ? "ai" : "human") : null;
  return (
    <div className="gh-compare">
      <span className="stat-label">{label}</span>
      {[["Agents", ai, "ai"], ["You", human, "human"]].map(([who, v, key]) => (
        <div key={key as string} className="gh-bar-row">
          <span className="gh-who">{who as string}</span>
          <span className="gh-track"><span className={`gh-fill gh-fill-${key}`} style={{ width: `${v === null ? 0 : Math.max(3, ((v as number) / top) * 100)}%` }} /></span>
          <strong className={win === key ? "gh-win" : ""}>{format(v as number | null)}</strong>
        </div>
      ))}
    </div>
  );
}

export function GithubView() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [allAccounts, setAllAccounts] = useState(false);
  const [stats, setStats] = useState<GithubStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [range, setRange] = useState<(typeof RANGES)[number]>(90);
  const [repo, setRepo] = useState<string | null>(null);
  const { rows } = useSessionRows();

  const load = useCallback((refresh: boolean) => {
    setLoading(true);
    setError(null);
    githubStats(refresh).then(setStats).catch((e) => setError(String(e))).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    getSettings().then((s) => { setEnabled(s.github.enabled); setAllAccounts(s.github.all_accounts); }).catch((e) => setError(String(e)));
  }, []);
  useEffect(() => {
    if (enabled) load(false);
  }, [enabled, load]);

  const enable = async () => {
    setLoading(true);
    try {
      await saveSettings({ ...(await getSettings()), github: { enabled: true, all_accounts: false } });
      setEnabled(true);
    } catch (e) {
      setError(String(e));
      setLoading(false);
    }
  };

  const useAllAccounts = async () => {
    setLoading(true);
    try {
      await saveSettings({ ...(await getSettings()), github: { enabled: true, all_accounts: true } });
      setAllAccounts(true);
      load(true);
    } catch (e) {
      setError(String(e));
      setLoading(false);
    }
  };

  const now = Date.now();
  const repos = useMemo(() => (stats?.repos ?? []).filter((r) => repo === null || r.repo === repo), [stats, repo]);
  const all = useMemo<Classified[]>(() => classify(repos, rows ?? []), [repos, rows]);
  const prs = within(all, range, now);
  const ai = prs.filter(isAi);
  const aiC = cohort(ai);
  const humanC = cohort(prs.filter((p) => p.origin === "human"));
  const marked = ai.filter((p) => p.origin === "marked").length;
  const issues = issueStats(within(repos.flatMap((r) => r.issues), range, now));
  const weeks = weekly(prs, range === 30 ? 5 : 13, now);
  const peak = Math.max(1, ...weeks.map((w) => w.ai + w.human + w.bot));
  const agents = byAgent(prs);
  const [connectedFor, setConnectedFor] = useState<string | null>(null);
  const failed = repos.filter((r) => r.error);
  const accountsToConnect = [...new Set(failed.filter((f) => f.connect && f.login).map((f) => f.login as string))].map((login) => [login, failed.filter((f) => f.login === login)] as const);
  const readable = repos.filter((r) => !r.error);
  const count = (r: { repo: string }) => prs.filter((p) => p.repo === r.repo).length;
  const active = readable.filter((r) => count(r) > 0).sort((a, b) => count(b) - count(a));
  const quiet = readable.filter((r) => count(r) === 0);

  if (enabled === null && !error) return <div className="loading"><span className="loading-bar" /></div>;
  if (enabled === false) return <>{error && <p className="callout callout-error" role="alert">{error}</p>}<Consent onEnable={enable} busy={loading} /></>;

  return (
    <div className="gh">
      <div className="projects-bar">
        <SearchSelect label="Repository" allLabel="All repositories" options={(stats?.repos ?? []).filter((r) => !r.error).map((r) => r.repo)} value={repo} onChange={setRepo} />
        <div className="filters" role="group" aria-label="Time range">
          {RANGES.map((r) => <button key={r} className={`seg ${range === r ? "seg-on" : ""}`} aria-pressed={range === r} onClick={() => setRange(r)}>Last {r} days</button>)}
        </div>
        <span className="muted gh-updated">{stats ? `Updated ${since(stats.fetched_at)} ago` : ""}</span>
        <button type="button" className="ghost" disabled={loading} onClick={() => load(true)}>{loading ? "Refreshing…" : "Refresh"}</button>
      </div>

      {error && (
        <div className="attention-item" role="alert">
          <AlertIcon size={16} />
          <span className="attention-text">{error}</span>
          <button type="button" className="ghost" onClick={() => load(true)}>Try again</button>
        </div>
      )}
      {!stats && !error && <div className="loading"><span className="loading-bar" /><p className="muted">Asking GitHub about your repositories…</p></div>}
      {stats && stats.repos.length === 0 && (
        <div className="empty">
          <h3>No GitHub repositories found</h3>
          <p className="muted">
            Looked at {stats.checked} project folder{stats.checked === 1 ? "" : "s"}. A project counts when its git remote <code>origin</code> points at GitHub
            (github.com, or an SSH alias for it).
            {stats.unmatched.length > 0 && <> No usable remote in: {stats.unmatched.join(", ")}.</>}
          </p>
        </div>
      )}

      {stats && stats.repos.length > 0 && (
        <>
          <section className="stats">
            <div className="stat"><span className="stat-label">Pull requests</span><span className="stat-value">{prs.length}</span><span className="stat-note">{aiC.merged + humanC.merged} merged · {aiC.open + humanC.open} open</span></div>
            <div className="stat"><span className="stat-label">Made with agents</span><span className="stat-value">{prs.length ? Math.round((ai.length / prs.length) * 100) : 0}%</span><span className="stat-note">{ai.length} PRs · {marked} marked · {ai.length - marked} likely</span></div>
            <div className="stat"><span className="stat-label">Issues opened</span><span className="stat-value">{issues.opened}</span><span className="stat-note">{issues.closed} closed · {issues.open} open</span></div>
            <div className="stat"><span className="stat-label">Issue close time</span><span className="stat-value">{issues.daysToClose === null ? "—" : duration(issues.daysToClose * 86_400_000)}</span><span className="stat-note">median</span></div>
          </section>

          <div className="two-col">
            <section className="card">
              <h2 className="card-title">Agents and you, side by side</h2>
              <Compare label="Merge rate" ai={aiC.mergeRate} human={humanC.mergeRate} format={pct} better="high" />
              <Compare label="Median time to merge" ai={aiC.hoursToMerge} human={humanC.hoursToMerge} format={hours} better="low" />
              <Compare label="Median size (lines changed)" ai={aiC.lines} human={humanC.lines} format={(v) => (v === null ? "—" : Math.round(v).toLocaleString())} better="low" />
              <p className="footnote">Merge rate counts finished PRs only (merged or closed unmerged). Medians, not averages, so one huge PR can't skew them.</p>
            </section>
            <section className="card">
              <h2 className="card-title">Pull requests per week</h2>
              <div className="gh-weeks" role="img" aria-label="Pull requests per week, agents and others">
                {weeks.map((w, i) => (
                  <div key={w.week} className="gh-week" title={`Week of ${w.week}: ${w.ai} agent, ${w.human} you, ${w.bot} bots`}>
                    <span className="gh-stack" style={{ height: `${((w.ai + w.human + w.bot) / peak) * 100}%` }}>
                      {w.bot > 0 && <span className="gh-seg gh-seg-bot" style={{ flex: w.bot }} />}
                      {w.human > 0 && <span className="gh-seg gh-seg-human" style={{ flex: w.human }} />}
                      {w.ai > 0 && <span className="gh-seg gh-seg-ai" style={{ flex: w.ai }} />}
                    </span>
                    <span className="muted gh-week-label" style={weeks.length > 8 && i % 2 === 1 ? { visibility: "hidden" } : undefined}>{new Date(`${w.week}T12:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
                  </div>
                ))}
              </div>
              <div className="focus-key"><span><i className="focus-dot gh-seg-ai" />Agents</span><span><i className="focus-dot gh-seg-human" />You</span><span><i className="focus-dot gh-seg-bot" />Bots</span></div>
            </section>
          </div>

          {agents.length > 0 && (
            <section className="card">
              <h2 className="card-title">By agent</h2>
              <table className="bp-table">
                <thead><tr><th>Agent</th><th>PRs</th><th>Merged</th><th>Merge rate</th><th>Median time to merge</th><th>Median lines</th></tr></thead>
                <tbody>
                  {agents.map((a) => (
                    <tr key={a.agent}>
                      <td>{["claude", "codex", "copilot"].includes(a.agent) ? <ProviderTag provider={a.agent as Provider} /> : a.agent}</td>
                      <td>{a.count}</td><td>{a.merged}</td><td>{pct(a.mergeRate)}</td><td>{hours(a.hoursToMerge)}</td><td>{a.lines === null ? "—" : Math.round(a.lines)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <div className="two-col">
            <section className="card">
              <h2 className="card-title">Repositories with pull requests</h2>
              {active.length === 0 ? <p className="muted">No pull requests in this period.</p> : (
                <ul className="gh-repos">
                  {active.map((r) => {
                    const list = prs.filter((p) => p.repo === r.repo);
                    const share = (list.filter(isAi).length / list.length) * 100;
                    return (
                      <li key={r.repo}>
                        <Repo name={r.repo} profile={r.profile} />
                        <span className="gh-track"><span className="gh-fill gh-fill-ai" style={{ width: `${share}%` }} /></span>
                        <span className="gh-repo-num"><strong>{list.length}</strong> PR{list.length === 1 ? "" : "s"} · {Math.round(share)}% agents</span>
                      </li>
                    );
                  })}
                </ul>
              )}
              {quiet.length > 0 && <p className="footnote">{quiet.length} more {quiet.length === 1 ? "repository has" : "repositories have"} no pull requests in this period.</p>}
            </section>
            <section className="card">
              <h2 className="card-title">Recent pull requests made with agents</h2>
              {ai.length === 0 ? <p className="muted">None in this period.</p> : (
                <ul className="gh-prs">
                  {[...ai].sort((a, b) => Date.parse(b.created) - Date.parse(a.created)).slice(0, 8).map((p) => (
                    <li key={`${p.repo}#${p.number}`}>
                      <div className="gh-pr-main">
                        <span className="gh-pr-title"><span className="gh-num">#{p.number}</span> {p.title}</span>
                        <span className="gh-pr-meta">
                          {p.by && AGENT_NAME[p.by] && <ProviderTag provider={p.by as Provider} />}
                          <span className={`gh-sure gh-sure-${p.origin}`}>{p.origin === "marked" ? "Confirmed" : "Likely"}</span>
                          <span>{why(p)}</span>
                        </span>
                        <span className="gh-pr-meta"><Repo name={p.repo} profile={repos.find((r) => r.repo === p.repo)?.profile} /><span>{since(p.created)} ago</span><span className="gh-add">+{p.additions}</span><span className="gh-del">−{p.deletions}</span></span>
                      </div>
                      <span className={`badge gh-state-${p.state}`}>{p.state}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {failed.length > 0 && (
            <section className="card gh-failed">
              <h2 className="card-title">{failed.length} {failed.length === 1 ? "repository" : "repositories"} I couldn't read yet</h2>
              {!allAccounts && (
                <div className="gh-fix">
                  <p>The GitHub account the CLI is using can't see these. They are probably cloned through another SSH profile of yours (like <code>personal</code>, <code>work</code>), which is another GitHub account.</p>
                  <div className="composer-buttons">
                    <button type="button" className="primary" disabled={loading} onClick={useAllAccounts}>Use all my signed-in accounts</button>
                    <span className="muted">Jharoka asks SSH which GitHub user each profile is, then reads with that account.</span>
                  </div>
                </div>
              )}
              {allAccounts && accountsToConnect.map(([login, list]) => (
                <div key={login} className="gh-fix">
                  <p>
                    <strong>{[...new Set(list.map((r) => r.profile).filter(Boolean))].join(", ") || "A profile"}</strong> signs in to GitHub as <strong>{login}</strong>, which the GitHub CLI doesn't have yet.
                    {connectedFor === login && <> A terminal window opened: pick “Login with a web browser”, approve while signed in to GitHub as <strong>{login}</strong>, then press Refresh.</>}
                  </p>
                  <div className="composer-buttons">
                    <button type="button" className="primary" onClick={() => { setConnectedFor(login); githubConnect().catch((e) => setError(String(e))); }}>Connect {login}</button>
                  </div>
                </div>
              ))}
              <ul className="gh-failed-list">{failed.map((f) => <li key={f.repo}><Repo name={f.repo} profile={f.profile} /><span className="muted">{f.error}</span></li>)}</ul>
            </section>
          )}

          <p className="footnote">
            <strong>Marked</strong> PRs carry a sign of an agent: its bot account, a <code>claude/</code>, <code>codex/</code> or <code>copilot/</code> branch, a footer or co-author line, or a label.
            <strong> Likely</strong> PRs have no sign but were opened while one of your agent sessions in that project was running, so they are a good guess, not proof. Bot PRs (like Dependabot) are kept out of the comparison. This measures how often agents are involved, not how good their work is.
          </p>
        </>
      )}
    </div>
  );
}
