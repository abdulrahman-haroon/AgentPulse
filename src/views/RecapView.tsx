import { useCallback, useEffect, useState } from "react";
import { dayRecap, type Recap } from "../api";
import { duration, money } from "../format";
import { ProviderTag } from "../components/Agents";
import { ChevronIcon } from "../components/Icons";
import { Avatar } from "./ProjectsView";

const MAX_BACK = 29;
const iso = (d: Date) => d.toLocaleDateString("en-CA");
const dayAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000));
const time = (secs: number) => duration(secs * 1000);
const parse = (date: string) => new Date(`${date}T12:00:00`);
const shift = (date: string, by: number) => iso(new Date(parse(date).getTime() + by * 86_400_000));

function heading(date: string) {
  if (date === dayAgo(0)) return "Today";
  if (date === dayAgo(1)) return "Yesterday";
  return parse(date).toLocaleDateString(undefined, { weekday: "long" });
}

export function RecapView() {
  const [date, setDate] = useState(() => dayAgo(0));
  const [recap, setRecap] = useState<Recap | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setRecap(null);
    setError(null);
    let current = true;
    dayRecap(date).then((r) => current && setRecap(r)).catch((e) => current && setError(String(e)));
    return () => {
      current = false;
    };
  }, [date]);
  useEffect(load, [load]);

  const oldest = dayAgo(MAX_BACK);
  const newest = dayAgo(0);
  const total = (f: (p: Recap["projects"][number]) => number) => recap?.projects.reduce((n, p) => n + f(p), 0) ?? 0;
  const activeTotal = total((p) => p.active_secs);
  const working = activeTotal + (recap?.waited_secs ?? 0) > 0 ? (activeTotal / (activeTotal + (recap?.waited_secs ?? 0))) * 100 : 100;
  const longest = Math.max(1, ...(recap?.projects.flatMap((p) => p.sessions.map((s) => s.active_secs)) ?? [1]));

  return (
    <>
      <div className="day-bar">
        <div className="day-nav">
          <button className="icon-only" aria-label="Previous day" disabled={date <= oldest} onClick={() => setDate(shift(date, -1))}>
            <span className="turn-left"><ChevronIcon /></span>
          </button>
          <div className="day-title">
            <strong>{heading(date)}</strong>
            <span className="muted">{parse(date).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}</span>
          </div>
          <button className="icon-only" aria-label="Next day" disabled={date >= newest} onClick={() => setDate(shift(date, 1))}>
            <span className="turn-right"><ChevronIcon /></span>
          </button>
        </div>
        <div className="day-tools">
          <input className="text day-pick" type="date" aria-label="Pick a day" value={date} min={oldest} max={newest} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <button className="ghost" disabled={date === newest} onClick={() => setDate(newest)}>Today</button>
          <button className="ghost" onClick={() => load()}>Refresh</button>
        </div>
      </div>

      {error && <p className="callout callout-error" role="alert">Couldn't build the recap: {error}</p>}
      {!recap && !error && <div className="loading"><span className="loading-bar" /><p className="muted">Reading that day's conversations…</p></div>}
      {recap && recap.projects.length === 0 && (
        <div className="empty">
          <h3>No agent work on this day</h3>
          <p className="muted">Pick another day, or start a session in any project.</p>
        </div>
      )}
      {recap && recap.projects.length > 0 && (
        <>
          <section className="card focus-card">
            <p className="focus-line">
              <strong>{recap.projects.reduce((n, p) => n + p.sessions.length, 0)} sessions</strong> across {recap.projects.length} project{recap.projects.length === 1 ? "" : "s"}.
              Agents worked for <strong>{time(total((p) => p.active_secs))}</strong>
              {recap.waited_secs > 0 && <> and waited <strong>{time(recap.waited_secs)}</strong> on you.</>}
            </p>
            {recap.waited_secs > 0 && (
              <>
                <div className="focus-bar" role="img" aria-label={`Agents working ${Math.round(working)}%, waiting on you ${100 - Math.round(working)}%`}>
                  <span className="focus-work" style={{ width: `${working}%` }} />
                  <span className="focus-wait" style={{ width: `${100 - working}%` }} />
                </div>
                <div className="focus-key"><span><i className="focus-dot focus-work" />Agents working {Math.round(working)}%</span><span><i className="focus-dot focus-wait" />Waiting on you {100 - Math.round(working)}%</span></div>
              </>
            )}
          </section>

          <section className="stats stats-3">
            <div className="stat">
              <span className="stat-label">Estimated cost</span>
              <span className="stat-value">{money(total((p) => p.cost))}</span>
              <span className="stat-note">{recap.projects.length} project{recap.projects.length === 1 ? "" : "s"}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Agent active time</span>
              <span className="stat-value">{time(total((p) => p.active_secs))}</span>
              <span className="stat-note">sessions side by side add up</span>
            </div>
            <div className="stat">
              <span className="stat-label">Waiting on you</span>
              <span className="stat-value">{time(recap.waited_secs)}</span>
              <span className="stat-note">
                {recap.waits ? `${recap.waits} replies, ${time(recap.waited_secs / recap.waits)} on average` : "no answered replies"}
              </span>
            </div>
          </section>
          <p className="footnote">Waiting on you runs from an agent's reply to your next message. Gaps over 30 minutes are left out, so it is an estimate.</p>

          <div className="recap-projects">
            {recap.projects.map((p) => (
              <section key={p.name} className="card recap-card">
                <div className="recap-head">
                  <Avatar name={p.name} size={30} />
                  <h2 className="recap-name">{p.name}</h2>
                  <span className="recap-chips">
                    <span className="chip">{money(p.cost)}</span>
                    <span className="chip">{time(p.active_secs)} active</span>
                    <span className="chip chip-wait">{time(p.waited_secs)} waiting on you</span>
                  </span>
                </div>
                <ul className="recap-list">
                  {p.sessions.map((s) => (
                    <li key={s.id}>
                      <ProviderTag provider={s.provider} />
                      <span className="recap-title" title={s.title}>{s.title}</span>
                      <span className="recap-bar" aria-hidden="true"><span style={{ width: `${Math.max(4, (s.active_secs / longest) * 100)}%` }} /></span>
                      <span className="recap-num">{time(s.active_secs)}{s.provider === "copilot" ? "" : ` · ${money(s.cost)}`}</span>
                    </li>
                  ))}
                </ul>
                {p.files.length > 0 && (
                  <details className="recap-files">
                    <summary>{p.files.length} file{p.files.length === 1 ? "" : "s"} changed</summary>
                    <ul className="changed">
                      {p.files.map((f) => <li key={f}><code>{f}</code></li>)}
                    </ul>
                  </details>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
