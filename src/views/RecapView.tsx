import { useCallback, useEffect, useState } from "react";
import { dayRecap, type Recap } from "../api";
import { duration, money } from "../format";
import { ProviderTag } from "../components/Agents";

const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toLocaleDateString("en-CA"); // YYYY-MM-DD, local
const time = (secs: number) => duration(secs * 1000);

export function RecapView() {
  const [date, setDate] = useState(() => day(0));
  const [recap, setRecap] = useState<Recap | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setRecap(null);
    setError(null);
    let current = true; // an older, slower answer must not replace a newer date's
    dayRecap(date).then((r) => current && setRecap(r)).catch((e) => current && setError(String(e)));
    return () => {
      current = false;
    };
  }, [date]);
  useEffect(load, [load]);

  const total = (f: (p: Recap["projects"][number]) => number) => recap?.projects.reduce((n, p) => n + f(p), 0) ?? 0;

  return (
    <>
      <div className="history-bar">
        <div className="filters" role="group" aria-label="Day">
          {[["Today", 0], ["Yesterday", 1]].map(([label, ago]) => (
            <button key={label} className={`seg ${date === day(Number(ago)) ? "seg-on" : ""}`} aria-pressed={date === day(Number(ago))} onClick={() => setDate(day(Number(ago)))}>
              {label}
            </button>
          ))}
          <input className="text" type="date" aria-label="Pick a day" value={date} min={day(29)} max={day(0)} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </div>
        <button className="ghost" onClick={() => load()}>Refresh</button>
      </div>

      {error && <p className="callout callout-error" role="alert">Couldn't build the recap: {error}</p>}
      {!recap && !error && <p className="muted">Reading that day's conversations…</p>}
      {recap && recap.projects.length === 0 && (
        <div className="empty">
          <h3>No agent work on this day</h3>
        </div>
      )}
      {recap && recap.projects.length > 0 && (
        <>
          <section className="tiles">
            <div className="tile">
              <span className="tile-label">Estimated cost</span>
              <span className="tile-value">{money(total((p) => p.cost))}</span>
              <span className="tile-note">{recap.projects.length} project{recap.projects.length === 1 ? "" : "s"}</span>
            </div>
            <div className="tile">
              <span className="tile-label">Agent active time</span>
              <span className="tile-value">{time(total((p) => p.active_secs))}</span>
              <span className="tile-note">sessions side by side add up</span>
            </div>
            <div className="tile">
              <span className="tile-label">Waiting on you (estimate)</span>
              <span className="tile-value">{time(recap.waited_secs)}</span>
              <span className="tile-note">
                {recap.waits ? `${recap.waits} replies, ${time(recap.waited_secs / recap.waits)} on average` : "no answered replies"}
              </span>
            </div>
          </section>
          <p className="footnote">Waiting on you: from an agent's reply to your next message. Gaps over 30 minutes are left out.</p>

          {recap.projects.map((p) => (
            <section key={p.name} className="card">
              <div className="card-head">
                <h2 className="card-title">{p.name}</h2>
                <span className="muted small-inline">
                  {money(p.cost)} · {time(p.active_secs)} active · {time(p.waited_secs)} waiting on you
                </span>
              </div>
              <ul className="recap-list">
                {p.sessions.map((s) => (
                  <li key={s.id}>
                    <ProviderTag provider={s.provider} />
                    <span className="recap-title" title={s.title}>{s.title}</span>
                    <span className="muted">{time(s.active_secs)}{s.provider === "copilot" ? "" : ` · ${money(s.cost)}`}</span>
                  </li>
                ))}
              </ul>
              {p.files.length > 0 && (
                <details>
                  <summary>{p.files.length} file{p.files.length === 1 ? "" : "s"} changed (Claude Code)</summary>
                  <ul className="changed">
                    {p.files.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                </details>
              )}
            </section>
          ))}
        </>
      )}
    </>
  );
}
