import { useState } from "react";
import { isAi, weekly, type Classified } from "../../githubStats";

const niceMax = (v: number) => (v <= 4 ? 4 : v <= 8 ? 8 : Math.ceil(v / 5) * 5);
const day = (iso: string, plus = 0) => new Date(Date.parse(`${iso}T12:00:00Z`) + plus * 86_400_000).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export function WeeklyChart({ prs, weeks, now }: { prs: Classified[]; weeks: number; now: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const data = weekly(prs, weeks, now);
  const top = niceMax(Math.max(1, ...data.map((w) => w.ai + w.human + w.bot)));
  const every = weeks > 14 ? 4 : weeks > 8 ? 2 : 1;
  const totals = { ai: prs.filter(isAi).length, human: prs.filter((p) => p.origin === "human").length, bot: prs.filter((p) => p.origin === "bot").length };
  const tip = hover === null ? null : data[hover];
  return (
    <div className="gh-chart">
      <div className="gh-chart-plot" onPointerLeave={() => setHover(null)}>
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="gh-grid" style={{ bottom: `calc(22px + (100% - 22px) * ${f})` }}><span>{Math.round(top * f)}</span></div>
        ))}
        <div className="gh-cols">
          {data.map((w, i) => {
            const total = w.ai + w.human + w.bot;
            return (
              <div
                key={w.week}
                className={`gh-col ${hover === i ? "gh-col-on" : hover !== null ? "gh-col-dim" : ""}`}
                tabIndex={0}
                role="img"
                aria-label={`Week of ${day(w.week)}: ${w.ai} with agents, ${w.human} by you, ${w.bot} by bots`}
                onPointerEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              >
                {total > 0 && <span className="gh-col-count">{total}</span>}
                <span className="gh-stack" style={{ height: `${(total / top) * 100}%` }}>
                  {w.bot > 0 && <span className="gh-seg gh-seg-bot" style={{ flex: w.bot }} />}
                  {w.human > 0 && <span className="gh-seg gh-seg-human" style={{ flex: w.human }} />}
                  {w.ai > 0 && <span className="gh-seg gh-seg-ai" style={{ flex: w.ai }} />}
                </span>
                <span className="gh-col-label" style={i % every ? { visibility: "hidden" } : undefined}>{day(w.week)}</span>
              </div>
            );
          })}
        </div>
        {tip && hover !== null && (
          <div className="gh-tip" style={{ left: `calc(34px + (100% - 34px) * ${(hover + 0.5) / data.length})` }} role="status">
            <strong>{day(tip.week)} – {day(tip.week, 6)}</strong>
            <span><i className="gh-key gh-seg-ai" />With agents <b>{tip.ai}</b></span>
            <span><i className="gh-key gh-seg-human" />By you <b>{tip.human}</b></span>
            <span><i className="gh-key gh-seg-bot" />Bots <b>{tip.bot}</b></span>
          </div>
        )}
      </div>
      <div className="gh-legend">
        <span><i className="gh-key gh-seg-ai" />With agents <strong>{totals.ai}</strong></span>
        <span><i className="gh-key gh-seg-human" />By you <strong>{totals.human}</strong></span>
        <span><i className="gh-key gh-seg-bot" />Bots <strong>{totals.bot}</strong></span>
      </div>
    </div>
  );
}
