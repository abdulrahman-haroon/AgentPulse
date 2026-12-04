import type { Dashboard } from "../api";
import { change, money, tokens } from "../format";
import { DailyBars, RankedBars } from "../components/Charts";

function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

export function InsightsView({ data }: { data: Dashboard }) {
  const pct = change(data.today_cost, data.yesterday_cost_by_now);
  const perSession = data.today_sessions ? data.today_cost / data.today_sessions : 0;
  const perRequest = data.today_requests ? data.today_cost / data.today_requests : 0;
  const cacheShare = data.today_cost + data.cache_saved_today > 0
    ? (data.cache_saved_today / (data.today_cost + data.cache_saved_today)) * 100
    : 0;

  return (
    <>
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
        plans aren't billed per token, and Copilot bills per request, so its sessions show tokens but no cost.
      </p>
    </>
  );
}
