import type { Dashboard } from "../api";
import { change, money, tokens } from "../format";
import { DailyBars, RankedBars } from "../components/Charts";
import { findings, modelStats, projection, rates, topSessions, weekOverWeek } from "../analytics";
import { useSessionRows, withinDays } from "../useSessionRows";
import { ProviderTag } from "../components/Agents";
import { AlertIcon, CheckIcon } from "../components/Icons";
import { GithubSnapshot } from "../components/GithubSnapshot";

function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

export function InsightsView({ data, onOpenGithub }: { data: Dashboard; onOpenGithub: () => void }) {
  const { rows, error } = useSessionRows();
  const month = withinDays(rows ?? [], 30);
  const today = new Date().toLocaleDateString("en-CA");
  const proj = projection(data.month_cost, today);
  const week = weekOverWeek(data.daily);
  const rate = rates(month);
  const found = findings(month);
  const models = modelStats(month);
  const modelTotal = models.reduce((s, m) => s + m.cost, 0) || 1;
  const top = topSessions(month, 5);

  const pct = change(data.today_cost, data.yesterday_cost_by_now);
  const perSession = data.today_sessions ? data.today_cost / data.today_sessions : 0;
  const perRequest = data.today_requests ? data.today_cost / data.today_requests : 0;
  const cacheShare = data.today_cost + data.cache_saved_today > 0
    ? (data.cache_saved_today / (data.today_cost + data.cache_saved_today)) * 100
    : 0;

  return (
    <>
      {error && <p className="callout callout-error" role="alert">Couldn't load session analysis: {error}</p>}
      <div className="ins-top">
        <section className="card ins-hero">
          <div className="ins-hero-head">
            <div>
              <span className="stat-label">Estimated spend today</span>
              <span className="hero-value">{money(data.today_cost)}</span>
            </div>
            {pct === null ? (
              <span className="delta delta-flat">No usage yesterday by now</span>
            ) : (
              <span className={`delta ${pct > 0 ? "delta-up" : "delta-down"}`}>
                {pct > 0 ? "▲" : "▼"} {Math.abs(pct).toFixed(0)}% vs yesterday by now ({money(data.yesterday_cost_by_now)})
              </span>
            )}
          </div>
          <div className="ins-chart">
            <span className="stat-label">Last 30 days</span>
            <DailyBars days={data.daily} />
          </div>
        </section>

        <section className="card ins-side">
          <span className="stat-label">Prompt caching saved you</span>
          <span className="stat-value stat-big">{money(data.cache_saved_today)}</span>
          <div className="track" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(cacheShare)} aria-label="Share of today's cost saved by caching">
            <div className="track-fill" style={{ width: `${Math.max(1, cacheShare)}%` }} />
          </div>
          <span className="stat-note">{cacheShare.toFixed(0)}% off what today would have cost</span>
          <dl className="ins-list">
            <div><dt>Burn rate</dt><dd>{money(data.burn_rate_per_hour)}<small>/h</small></dd></div>
            <div><dt>Per request</dt><dd>{money(perRequest)}</dd></div>
            <div><dt>Per session</dt><dd>{money(perSession)}</dd></div>
          </dl>
        </section>
      </div>

      <GithubSnapshot days={30} onOpen={onOpenGithub} />
      <div className="ins-row">
        <section className="card">
          <h2 className="card-title">This month</h2>
          <div className="proj">
            <span className="stat-value stat-big">{money(proj.spent)}</span>
            <span className="muted">so far, on pace for <strong>{money(proj.projected)}</strong></span>
          </div>
          <div className="track" role="meter" aria-valuemin={0} aria-valuemax={proj.length} aria-valuenow={proj.dayOfMonth} aria-label="Days of the month elapsed">
            <div className="track-fill" style={{ width: `${(proj.dayOfMonth / proj.length) * 100}%` }} />
          </div>
          <span className="stat-note">day {proj.dayOfMonth} of {proj.length}</span>
        </section>
        <section className="card">
          <h2 className="card-title">Last 7 days</h2>
          <div className="proj">
            <span className="stat-value stat-big">{money(week.this7)}</span>
            {week.change !== null && <span className={`delta ${week.change > 0 ? "delta-up" : "delta-down"}`}>{week.change > 0 ? "▲" : "▼"} {Math.abs(week.change).toFixed(0)}% vs the 7 days before</span>}
          </div>
          <dl className="ins-list">
            <div><dt>Per session</dt><dd>{money(rate.perSession)}</dd></div>
            <div><dt>Per active hour</dt><dd>{money(rate.perHour)}</dd></div>
            <div><dt>Per request</dt><dd>{money(rate.perRequest)}</dd></div>
          </dl>
          <span className="stat-note">30-day averages, priced sessions only</span>
        </section>
      </div>

      <section className="card">
        <h2 className="card-title">Worth a look</h2>
        {found.length === 0 ? (
          <p className="ok-line"><CheckIcon /> Nothing stands out in the last 30 days: no short jobs on pricey models, no runaway sessions.</p>
        ) : (
          <ul className="findings">
            {found.map((f) => (
              <li key={f.id}>
                <AlertIcon size={16} />
                <span className="finding-text"><strong>{f.title}</strong><span className="muted">{f.detail}</span></span>
                <span className="finding-save">~{money(f.saving)}<small>possible</small></span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="two-col">
        <section className="card">
          <h2 className="card-title">Models · 30 days</h2>
          {models.length === 0 ? <p className="muted">No priced usage yet.</p> : (
            <ul className="model-list">
              {models.map((m) => (
                <li key={m.model}>
                  <span className="model-name">{m.model.replace(/^claude-/, "")}</span>
                  <span className="recap-bar" aria-hidden="true"><span style={{ width: `${Math.max(3, (m.cost / modelTotal) * 100)}%` }} /></span>
                  <span className="model-num">{money(m.cost)}<small>${m.perMTok.toFixed(2)}/M tok</small></span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h2 className="card-title">Most expensive sessions · 30 days</h2>
          {top.length === 0 ? <p className="muted">No priced sessions yet.</p> : (
            <ul className="recap-list">
              {top.map((r, i) => (
                <li key={i}>
                  <ProviderTag provider={r.provider} />
                  <span className="recap-title" title={r.title}>{r.title}<span className="muted"> · {r.project}</span></span>
                  <span className="recap-num">{money(r.cost)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="stats">
        <Stat label="Tokens" value={tokens(data.today_tokens)} note="used today" />
        <Stat label="API requests" value={data.today_requests.toLocaleString()} note="made today" />
        <Stat label="Sessions" value={data.today_sessions} note="with activity today" />
        <Stat
          label="Most expensive session"
          value={data.top_session_today ? money(data.top_session_today.cost) : "—"}
          note={data.top_session_today?.name ?? "no sessions yet"}
        />
      </section>

      <div className="two-col">
        <section className="card">
          <h2 className="card-title">By model</h2>
          <RankedBars items={data.models_today.map((m) => ({ ...m, name: m.name.replace(/^claude-/, "") }))} empty="No usage yet today." share />
        </section>
        <section className="card">
          <h2 className="card-title">By agent</h2>
          <RankedBars items={data.providers_today} empty="No usage yet today." share />
        </section>
      </div>

      <p className="footnote">
        Costs are what these tokens would cost at API prices (Anthropic for Claude, OpenAI for Codex). Subscription
        plans aren't billed per token. Copilot credit values are shown separately in session views and are not included in these costs.
        Session-based 30-day figures include the available history of sessions active in that period. GitHub accounts do not change these local log totals.
      </p>
    </>
  );
}
