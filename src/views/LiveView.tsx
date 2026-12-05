import { ClaudeLimitNote } from "../components/ClaudeLimitNote";
import { useEffect, useState } from "react";
import { editCollisions, type Collision, type Dashboard } from "../api";
import { money } from "../format";
import { SessionCard } from "../components/SessionCard";
import { ApprovalCard } from "../components/ApprovalCard";
import { LimitBars } from "../components/Charts";
import { ProviderTag } from "../components/Agents";
import { AgentsIcon, AlertIcon, PulseIcon, SpinIcon, SparkIcon } from "../components/Icons";

const ORDER = ["claude", "copilot", "codex"] as const;
const GROUPS = [
  { id: "needs", label: "Needs you", hint: "Asked a question or waiting for permission", states: ["needs_you"], dot: "needs_you" },
  { id: "done", label: "Finished", hint: "Replied and waiting for your next message", states: ["done"], dot: "done" },
  { id: "working", label: "Working", hint: "In the middle of a task", states: ["working"], dot: "working" },
  { id: "idle", label: "Idle", hint: "Quiet for a while", states: ["idle"], dot: "idle" },
] as const;

function Kpi({ label, value, note, tone, icon }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: string; icon: React.ReactNode }) {
  return (
    <div className={`kpi ${tone ? `kpi-${tone}` : ""}`}>
      <span className="kpi-label">{icon}{label}</span>
      <span className="kpi-value">{value}</span>
      {note && <span className="kpi-note">{note}</span>}
    </div>
  );
}

export function LiveView({ data, hooksMissing, statusLineOn, onSettings }: { data: Dashboard; hooksMissing: boolean; statusLineOn: boolean; onSettings: () => void }) {
  const now = Date.now();
  const delta = data.today_cost - data.yesterday_cost_by_now;
  const replies = new Map(data.replies.map((r) => [r.session_id, r]));
  const needs = Math.max(data.needs_you, data.approvals.length);
  const [hintHidden, setHintHidden] = useState(() => localStorage.getItem("agentpulse.hideHooksHint") === "1");
  const hideHint = () => {
    localStorage.setItem("agentpulse.hideHooksHint", "1");
    setHintHidden(true);
  };
  // Reads the active sessions' logs, so far less often than the dashboard.
  const [collisions, setCollisions] = useState<Collision[]>([]);
  useEffect(() => {
    const check = () => editCollisions().then(setCollisions).catch(() => {});
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, []);
  const [limitHidden, setLimitHidden] = useState(() => localStorage.getItem("agentpulse.hideLimitNote") === "1");
  const hideLimit = () => {
    localStorage.setItem("agentpulse.hideLimitNote", "1");
    setLimitHidden(true);
  };
  const noteNeeded = data.sessions.some((s) => s.provider === "claude") && !data.limits.some((l) => l.provider === "claude") && (!statusLineOn || !limitHidden);
  const claudeNote = noteNeeded ? <ClaudeLimitNote data={data} statusLineOn={statusLineOn} onSettings={onSettings} onHide={hideLimit} /> : null;
  const providers = new Set(data.sessions.map((s) => s.provider)).size;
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

      {((hooksMissing && !hintHidden) || claudeNote) && (
        <section className="attention" aria-label="Needs setup">
          {hooksMissing && !hintHidden && (
            <div className="attention-item" role="note">
              <AlertIcon size={16} />
              <span className="attention-text"><strong>Claude Code hooks are not connected.</strong> States are guessed from logs; connect for instant, exact states and "needs you" alerts.</span>
              <button type="button" className="primary" onClick={onSettings}>Connect</button>
              <button type="button" className="ghost" onClick={hideHint}>Dismiss</button>
            </div>
          )}
          {claudeNote}
        </section>
      )}

      {data.limits.length > 0 && (
        <section className="card">
          <div className="card-head">
            <h2 className="card-title">Plan usage</h2>
            <span className="muted small-inline">from the agents themselves; Copilot is an estimate</span>
          </div>
          <LimitBars limits={data.limits} now={now} />
        </section>
      )}

      {data.sessions.length === 0 ? (
        <div className="empty">
          <h3>No sessions in the last 8 hours</h3>
          <p className="muted">Start Claude Code, Codex or Copilot CLI in any project and it shows up here.</p>
        </div>
      ) : (
        GROUPS.map((g) => {
          const list = data.sessions.filter((s) => (g.states as readonly string[]).includes(s.state));
          if (list.length === 0) return null;
          return (
            <section key={g.id} className={`live-group live-group-${g.id}`} aria-label={g.label}>
              <header className="live-group-head">
                <span className={`dot dot-${g.dot}`} aria-hidden="true" />
                <h2>{g.label}</h2>
                <span className="muted">{list.length}</span>
                <span className="live-group-hint">{g.hint}</span>
              </header>
              <div className="live-list">
                {ORDER.flatMap((p) => {
                  const rows = list.filter((s) => s.provider === p);
                  if (rows.length === 0) return [];
                  return [
                    providers > 1 && <div key={`h-${p}`} className="live-sub"><ProviderTag provider={p} /><span>{rows.length}</span></div>,
                    ...rows.map((s) => <SessionCard key={s.id} s={s} reply={replies.get(s.id)} now={now} />),
                  ];
                })}
              </div>
            </section>
          );
        })
      )}
    </>
  );
}
