import { ClaudeLimitNote } from "../components/ClaudeLimitNote";
import { useEffect, useState } from "react";
import { editCollisions, type Collision, type Dashboard } from "../api";
import { money } from "../format";
import { SessionCard } from "../components/SessionCard";
import { ApprovalCard } from "../components/ApprovalCard";
import { LimitBars } from "../components/Charts";
import { CalibrateClaude } from "../components/CalibrateClaude";
import { ProviderTag, providerName } from "../components/Agents";
import { AgentsIcon, AlertIcon, PulseIcon, SpinIcon, SparkIcon } from "../components/Icons";

const ORDER = ["claude", "copilot", "codex"] as const;
const RANK: Record<string, number> = { needs_you: 0, working: 1, done: 2, idle: 3 };
const STATE_WORD: Record<string, string> = { needs_you: "needs you", working: "working", done: "finished", idle: "idle" };

function Kpi({ label, value, note, tone, icon }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: string; icon: React.ReactNode }) {
  return (
    <div className={`kpi ${tone ? `kpi-${tone}` : ""}`}>
      <span className="kpi-label">{icon}{label}</span>
      <span className="kpi-value">{value}</span>
      {note && <span className="kpi-note">{note}</span>}
    </div>
  );
}

export function LiveView({ data, hooksMissing, statusLineOn, onSettings, onRefresh, onOpenSession }: { data: Dashboard; hooksMissing: boolean; statusLineOn: boolean; onSettings: () => void; onRefresh: () => void; onOpenSession: (id: string) => void }) {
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
            <span className="muted small-inline">Reported usage and local estimates</span>
          </div>
          <LimitBars limits={data.limits} now={now} />
          {data.limits.some((l) => l.provider === "claude" && l.estimate) && (
            <div className="limits-foot"><CalibrateClaude calibrated={data.claude_calibrated} onDone={onRefresh} /></div>
          )}
        </section>
      )}

      {data.sessions.length === 0 ? (
        <div className="empty">
          <h3>No sessions in the last 8 hours</h3>
          <p className="muted">Start Claude Code, Codex or Copilot CLI in any project and it shows up here.</p>
        </div>
      ) : (
        ORDER.map((p) => {
          const list = data.sessions
            .filter((s) => s.provider === p)
            .sort((x, y) => RANK[x.state] - RANK[y.state] || new Date(y.last_active).getTime() - new Date(x.last_active).getTime());
          if (list.length === 0) return null;
          const counts = Object.keys(RANK)
            .map((st) => [st, list.filter((s) => s.state === st).length] as const)
            .filter(([, n]) => n > 0);
          return (
            <section key={p} className="live-group" aria-label={providerName(p)}>
              <header className="live-group-head">
                <ProviderTag provider={p} />
                <span className="live-counts">
                  {counts.map(([st, n]) => <span key={st} className={`live-count live-count-${st}`}><span className={`dot dot-${st}`} aria-hidden="true" />{n} {STATE_WORD[st]}</span>)}
                </span>
              </header>
              <div className="live-list">
                {list.map((s) => <SessionCard key={s.id} s={s} reply={replies.get(s.id)} now={now} onOpen={onOpenSession} />)}
              </div>
              {p === "copilot" && <p className="footnote">Credit value is the USD equivalent of locally reported AI credits, not necessarily an extra charge. 1 credit = $0.01.</p>}
            </section>
          );
        })
      )}

      <details className="live-help">
        <summary>What do “Terminal closed” and “Stop” mean?</summary>
        <dl>
          <dt>Terminal closed</dt>
          <dd>
            Claude Code only writes to its log while it works, so when you close a terminal window in the middle of a task, nothing says it ended. Jharoka now checks
            whether that terminal window and the Claude Code program are still there. If they are gone, the session is shown as idle (“Terminal closed”) instead of
            “Working”, and it stops counting as busy or as needing you.
          </dd>
          <dt>Quiet for 15+ min</dt>
          <dd>
            A session whose terminal Jharoka can't see, and that has written nothing for 15 minutes, is shown as idle. If it is really still running, it goes back to
            “Working” the moment it writes again. <strong>Not running?</strong> does the same right away, when you know a session is dead.
          </dd>
          <dt>Stop</dt>
          <dd>
            The Stop button ends the Claude Code program of a terminal session that is working or waiting, and anything it started (a running command). Files it already
            wrote stay as they are; the task it was doing is not finished. You can pick the conversation up again with “Resume in terminal”. It never touches VS Code
            sessions, other agents, or anything but Claude Code itself, and it only appears for sessions started after Jharoka's hooks were connected.
          </dd>
        </dl>
      </details>
    </>
  );
}
