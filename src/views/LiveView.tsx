import { ClaudeLimitNote } from "../components/ClaudeLimitNote";
import { useEffect, useState } from "react";
import { editCollisions, type Collision, type Dashboard } from "../api";
import { money } from "../format";
import { SessionCard } from "../components/SessionCard";
import { ApprovalCard } from "../components/ApprovalCard";
import { LimitBars } from "../components/Charts";
import { AgentsIcon, AlertIcon, PulseIcon, SpinIcon, SparkIcon } from "../components/Icons";

function Kpi({ label, value, note, tone, icon }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: string; icon: React.ReactNode }) {
  return (
    <div className={`kpi ${tone ? `kpi-${tone}` : ""}`}>
      <span className="kpi-label">{icon}{label}</span>
      <span className="kpi-value">{value}</span>
      {note && <span className="kpi-note">{note}</span>}
    </div>
  );
}

export function LiveView({ data, hooksMissing }: { data: Dashboard; hooksMissing: boolean }) {
  const now = Date.now();
  const delta = data.today_cost - data.yesterday_cost_by_now;
  const replies = new Map(data.replies.map((r) => [r.session_id, r]));
  const needs = Math.max(data.needs_you, data.approvals.length);
  // The inbox: sessions where it's your turn (a question, or a finished reply).
  const [waitingOnly, setWaitingOnly] = useState(false);
  const waiting = data.sessions.filter((s) => s.state === "needs_you" || s.state === "done");
  const shown = waitingOnly ? waiting : data.sessions;
  // Reads the active sessions' logs, so far less often than the dashboard.
  const [collisions, setCollisions] = useState<Collision[]>([]);
  useEffect(() => {
    const check = () => editCollisions().then(setCollisions).catch(() => {});
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, []);
  const titleOf = (id: string) => data.sessions.find((s) => s.id === id)?.title ?? "another session";
  return (
    <>
      {data.approvals.length > 0 && (
        <section className="approvals" aria-label="Waiting for your approval">
          {data.approvals.map((a) => <ApprovalCard key={a.request_id} a={a} />)}
        </section>
      )}

      {collisions.map((c) => (
        <p key={c.sessions.join()} className="callout" role="status">
          <strong>Same files in two sessions:</strong> “{titleOf(c.sessions[0])}” and “{titleOf(c.sessions[1])}” both edited{" "}
          {c.files.slice(0, 3).join(", ")}{c.files.length > 3 ? ` and ${c.files.length - 3} more` : ""} in the last 2 hours.
        </p>
      ))}

      <section className="kpis" aria-label="Right now">
        <Kpi label="Need you" icon={<AlertIcon />} value={needs} tone={needs ? "needs" : undefined} note={needs ? "waiting on you" : "nothing waiting"} />
        <Kpi label="Working" icon={<SpinIcon />} value={data.working} tone={data.working ? "working" : undefined} note="mid-task" />
        <Kpi label="Sub-agents" icon={<AgentsIcon />} value={data.agents_running} tone={data.agents_running ? "agents" : undefined} note="helping sessions" />
        <Kpi
          label="Today"
          icon={<SparkIcon size={14} />}
          value={money(data.today_cost)}
          note={<><span className={delta > 0 ? "up" : "down"}>{delta >= 0 ? "+" : "−"}{money(Math.abs(delta))}</span> vs yesterday</>}
        />
        <Kpi label="Burn rate" icon={<PulseIcon size={14} />} value={<>{money(data.burn_rate_per_hour)}<small>/h</small></>} note="last 60 minutes" />
      </section>

      {data.limits.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Plan usage</h2>
            <span className="muted small-inline">from the agents themselves; Copilot is an estimate</span>
          </div>
          <LimitBars limits={data.limits} now={now} />
          <ClaudeLimitNote data={data} />
        </section>
      )}
      {data.limits.length === 0 && <section className="card"><ClaudeLimitNote data={data} /></section>}

      {hooksMissing && (
        <p className="callout">
          Claude Code hooks aren't connected, so its states come from the logs: <strong>Done</strong> when the last
          reply finished, otherwise <strong>Working</strong> or <strong>Idle</strong> by recent activity. Connect them in
          <strong> Settings</strong> for instant, exact states and "needs you" alerts.
        </p>
      )}

      <div className="section-head">
        <h2>Sessions</h2>
        <span className="muted">{data.sessions.length} in the last 8 hours</span>
        <div className="filters section-filters" role="group" aria-label="Show">
          <button className={`seg ${waitingOnly ? "" : "seg-on"}`} aria-pressed={!waitingOnly} onClick={() => setWaitingOnly(false)}>All</button>
          <button className={`seg ${waitingOnly ? "seg-on" : ""}`} aria-pressed={waitingOnly} onClick={() => setWaitingOnly(true)}>Waiting for you ({waiting.length})</button>
        </div>
      </div>
      {shown.length === 0 ? (
        <div className="empty">
          <h3>{waitingOnly ? "Nothing is waiting for you" : "No sessions in the last 8 hours"}</h3>
          <p className="muted">{waitingOnly ? "Sessions that ask something or finish a reply show up here." : "Start Claude Code, Codex or Copilot CLI in any project and it shows up here."}</p>
        </div>
      ) : (
        <div className="sessions">
          {shown.map((s) => <SessionCard key={s.id} s={s} reply={replies.get(s.id)} now={now} />)}
        </div>
      )}
    </>
  );
}
