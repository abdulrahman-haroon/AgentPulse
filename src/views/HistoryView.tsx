import { useState } from "react";
import type { Dashboard } from "../api";
import { money, tokens } from "../format";
import { DailyBars, Heatmap, RankedBars } from "../components/Charts";

import { sessionHistory } from "../api";
import { activeDays, busiestDay, weekdayAverages } from "../analytics";
import { useSessionRows, withinDays } from "../useSessionRows";
import { duration } from "../format";
import { download, sessionsCsv } from "../csv";
import { GithubSnapshot } from "../components/GithubSnapshot";

const RANGES = [7, 30] as const;

export function HistoryView({ data, onOpenGithub }: { data: Dashboard; onOpenGithub: () => void }) {
  const [range, setRange] = useState<(typeof RANGES)[number]>(30);
  const days = data.daily.slice(-range);
  const total = days.reduce((s, d) => s + d.cost, 0);
  const totalTokens = days.reduce((s, d) => s + d.tokens, 0);
  const active = activeDays(days);
  const [error, setError] = useState<string | null>(null);
  const { rows, error: rowsError } = useSessionRows();
  const inRange = withinDays(rows ?? [], range);
  const best = busiestDay(days);
  const weekdays = weekdayAverages(days);
  const topWeekday = Math.max(0.01, ...weekdays);
  const activeSecs = inRange.reduce((s, r) => s + r.active_secs, 0);
  const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  // Every listed session (not just the selected range), saved by the webview to Downloads.
  const exportCsv = () => {
    setError(null);
    sessionHistory().then((rows) => download("jharoka-sessions.csv", sessionsCsv(rows))).catch((e) => setError(String(e)));
  };

  return (
    <>
      <div className="history-bar">
        <div className="filters" role="group" aria-label="Time range">
          {RANGES.map((r) => (
            <button key={r} className={`seg ${range === r ? "seg-on" : ""}`} aria-pressed={range === r} onClick={() => setRange(r)}>
              Last {r} days
            </button>
          ))}
        </div>
        <button className="ghost" onClick={exportCsv}>Export sessions (CSV)</button>
      </div>
      {error && <p className="reply-error" role="alert">{error}</p>}
      {rowsError && <p className="reply-error" role="alert">Couldn't load sessions: {rowsError}</p>}

      <section className="stats">
        <div className="stat"><span className="stat-label">Spend</span><span className="stat-value">{money(total)}</span><span className="stat-note">{money(active ? total / active : 0)} per active day</span></div>
        <div className="stat"><span className="stat-label">Highest-spend day</span><span className="stat-value">{best ? money(best.cost) : "—"}</span><span className="stat-note">{best ? new Date(`${best.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }) : "no priced usage"}</span></div>
        <div className="stat"><span className="stat-label">Sessions</span><span className="stat-value">{inRange.length}</span><span className="stat-note">{active} active {active === 1 ? "day" : "days"}</span></div>
        <div className="stat"><span className="stat-label">Agent time</span><span className="stat-value">{duration(activeSecs * 1000)}</span><span className="stat-note">{tokens(totalTokens)} tokens</span></div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Estimated cost per day</h2>
          <span className="muted">
            {money(total)} · {tokens(totalTokens)} tokens · {active} active days · {money(active ? total / active : 0)}/active day
          </span>
        </div>
        <DailyBars days={days} />
      </section>
      <p className="footnote">Usage comes from local agent logs, not GitHub accounts. Agent time includes available history for sessions active in the selected period, not only time within it.</p>
      <GithubSnapshot days={range} onOpen={onOpenGithub} />

      <div className="history-grid">
        <section className="card">
          <h2 className="card-title">Top projects · 30 days</h2>
          <RankedBars items={data.projects} empty="No project activity yet." />
          <p className="footnote">Up to eight projects ranked by estimated API cost. Copilot credit usage is not a dollar cost.</p>
        </section>
        <section className="card heat-card">
          <h2 className="card-title">When you work · 30 days</h2>
          <Heatmap grid={data.heatmap} />
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Average spend by weekday · last {range} days</h2>
        <ul className="weekdays">
          {weekdays.map((v, i) => (
            <li key={NAMES[i]}>
              <span className="weekday-bar"><span style={{ height: `${Math.max(3, (v / topWeekday) * 100)}%` }} title={money(v)} /></span>
              <strong>{NAMES[i]}</strong>
              <span className="muted">{money(v)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
