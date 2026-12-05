import { isAi, weekly, type Classified } from "../../githubStats";

const niceMax = (v: number) => (v <= 4 ? 4 : v <= 8 ? 8 : Math.ceil(v / 5) * 5);

export function WeeklyChart({ prs, weeks, now }: { prs: Classified[]; weeks: number; now: number }) {
  const data = weekly(prs, weeks, now);
  const top = niceMax(Math.max(1, ...data.map((w) => w.ai + w.human + w.bot)));
  const every = weeks > 14 ? 4 : weeks > 8 ? 2 : 1;
  const totals = { ai: prs.filter(isAi).length, human: prs.filter((p) => p.origin === "human").length, bot: prs.filter((p) => p.origin === "bot").length };
  return (
    <div className="gh-chart">
      <div className="gh-chart-plot">
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="gh-grid" style={{ bottom: `${f * 100}%` }}><span>{Math.round(top * f)}</span></div>
        ))}
        <div className="gh-cols">
          {data.map((w, i) => {
            const total = w.ai + w.human + w.bot;
            return (
              <div key={w.week} className="gh-col" title={`Week of ${w.week}: ${w.ai} with agents, ${w.human} by you, ${w.bot} by bots`}>
                {total > 0 && <span className="gh-col-count">{total}</span>}
                <span className="gh-stack" style={{ height: `${(total / top) * 100}%` }}>
                  {w.bot > 0 && <span className="gh-seg gh-seg-bot" style={{ flex: w.bot }} />}
                  {w.human > 0 && <span className="gh-seg gh-seg-human" style={{ flex: w.human }} />}
                  {w.ai > 0 && <span className="gh-seg gh-seg-ai" style={{ flex: w.ai }} />}
                </span>
                <span className="gh-col-label" style={i % every ? { visibility: "hidden" } : undefined}>{new Date(`${w.week}T12:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="gh-legend">
        <span><i className="gh-key gh-seg-ai" />With agents <strong>{totals.ai}</strong></span>
        <span><i className="gh-key gh-seg-human" />By you <strong>{totals.human}</strong></span>
        <span><i className="gh-key gh-seg-bot" />Bots <strong>{totals.bot}</strong></span>
      </div>
    </div>
  );
}
