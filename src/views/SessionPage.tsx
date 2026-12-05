import { useCallback, useEffect, useState } from "react";
import { continueSession, focusSession, forkSession, handoff, openSession, sessionHistory, type Dashboard, type SessionRow, type StartAgent } from "../api";
import { ProviderTag } from "../components/Agents";
import { ArrowLeftIcon } from "../components/Icons";
import { EditPanel, FilesPanel, HistoryPanel } from "../components/SessionPanels";
import { StatusBadge } from "../components/StatusBadge";
import { duration, money, tokens } from "../format";

type Tab = "history" | "summary" | "files" | "notes";
const AGENTS: [StartAgent, string][] = [["claude", "Claude Code"], ["codex", "Codex"], ["copilot", "Copilot CLI"]];
const WHEN = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const LONG_SESSION = 150;

type Notice = { ok: boolean; text: string } | null;

export function SessionPage({ id, data, onBack }: { id: string; data: Dashboard | null; onBack: () => void }) {
  const [row, setRow] = useState<SessionRow | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>("history");
  const [summary, setSummary] = useState<string | null>(null);
  const [next, setNext] = useState("");
  const [agent, setAgent] = useState<StartAgent>("claude");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(() => sessionHistory().then((rows) => setRow(rows.find((r) => r.id === id) ?? null)).catch((e) => setNotice({ ok: false, text: String(e) })), [id]);
  useEffect(() => { load(); }, [load]);
  const writeSummary = useCallback(() => handoff(id).then(setSummary).catch((e) => setNotice({ ok: false, text: String(e) })), [id]);
  useEffect(() => { writeSummary(); }, [writeSummary]);
  useEffect(() => { if (row && (row.provider === "claude" || row.provider === "codex" || row.provider === "copilot")) setAgent(row.provider); }, [row?.provider]);

  const act = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await work();
      setNotice({ ok: true, text: done });
    } catch (e) {
      setNotice({ ok: false, text: String(e) });
    } finally {
      setBusy(false);
    }
  };

  if (row === undefined) return <div className="loading"><span className="loading-bar" /></div>;
  if (row === null) {
    return (
      <div className="session-page">
        <button type="button" className="back-link" onClick={onBack}>← Back</button>
        <div className="empty"><h3>This session is no longer in the logs</h3><p className="muted">The agent deleted its log, and no saved copy exists.</p></div>
      </div>
    );
  }

  const live = data?.sessions.find((s) => s.id === id);
  const claude = row.provider === "claude";
  const vscode = row.entrypoint.includes("vscode");
  const resumeLabel = row.entrypoint === "visual-studio" ? "Open in Visual Studio" : vscode || !claude ? "Open in VS Code" : "Resume in terminal";
  const summaryReady = (summary ?? "").trim().length >= 20;

  return (
    <div className="session-page">
      <header className="card sp-head">
        <button type="button" className="back-chip" onClick={onBack} aria-label="Back" title="Back"><ArrowLeftIcon size={16} /></button>
        <div className="sp-title">
          <h2>{row.title}</h2>
          <p className="sp-meta">
            <ProviderTag provider={row.provider} />
            <span className="gh-owner">{row.project}</span>
            {live && <StatusBadge state={live.state} />}
            <span>{WHEN.format(new Date(row.last_active))}</span>
            <span>{duration(row.active_secs * 1000)} active</span>
            {row.model && <span>{row.model.replace(/^claude-/, "")}</span>}
            <span>{row.requests} requests · {tokens(row.tokens)} tokens</span>
            {row.provider !== "copilot" && <span>{money(row.cost)}</span>}
          </p>
        </div>
      </header>

      {notice && <p className={notice.ok ? "callout" : "callout callout-error"} role={notice.ok ? "status" : "alert"}>{notice.text}</p>}

      <section className="card">
        <h3 className="card-title">Continue this work</h3>
        {row.requests >= LONG_SESSION && (
          <p className="sp-hint">This is a long session ({row.requests} requests). Every message in it re-reads everything before it, so a fresh start from a summary usually costs less and stays sharper.</p>
        )}
        <div className="sp-options">
          <div className="sp-option">
            <strong>Pick up where it stopped</strong>
            <p className="muted">The same conversation with its full history. Best for a short break or a small follow-up.</p>
            <button type="button" className="ghost" disabled={busy || row.saved} onClick={() => act(() => (claude ? openSession(id) : focusSession(id)), "Opened.")}>{resumeLabel}</button>
          </div>
          {claude && (
            <div className="sp-option">
              <strong>Branch from it</strong>
              <p className="muted">A new session that starts with this one's full history. The original stays exactly as it is, so you can try a different direction.</p>
              <button type="button" className="ghost" disabled={busy || row.saved} onClick={() => act(() => forkSession(id), "A terminal opened with a branch of this session.")}>Branch in terminal</button>
            </div>
          )}
          <div className="sp-option sp-option-wide">
            <strong>Start fresh from a summary</strong>
            <p className="muted">A new session of any agent that begins with the summary below instead of the whole history: smaller context, cheaper, and you can switch agent.</p>
            <div className="agent-cards" role="radiogroup" aria-label="Agent for the new session">
              {AGENTS.map(([a, name]) => (
                <label key={a} className={`agent-card ${agent === a ? "agent-card-on" : ""}`}>
                  <input type="radio" name="sp-agent" className="sr-only" checked={agent === a} onChange={() => setAgent(a)} />
                  <span className="agent-card-name">{name}</span>
                </label>
              ))}
            </div>
            <textarea className="sp-next" rows={2} maxLength={2000} value={next} onChange={(e) => setNext(e.target.value)} placeholder="What should the new session do next? (optional)" aria-label="What the new session should do next" />
            <div className="composer-buttons">
              <button type="button" className="primary" disabled={busy || !summaryReady} onClick={() => act(() => continueSession(id, agent, summary ?? "", next), "A terminal opened with the new session. It reads the summary first.")}>Start new session with this summary</button>
              <button type="button" className="link-btn" onClick={() => setTab("summary")}>Review or edit the summary</button>
            </div>
          </div>
        </div>
      </section>

      <div className="tabs" role="tablist" aria-label="Session sections">
        {([["history", "Conversation"], ["summary", "Summary"], ...(claude && !row.saved ? [["files", "Files changed"]] : []), ["notes", "Name and notes"]] as [Tab, string][]).map(([t, label]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={`tab ${tab === t ? "tab-on" : ""}`} onClick={() => setTab(t)}>{label}</button>
        ))}
      </div>

      <section className="card">
        {tab === "history" && <HistoryPanel id={id} />}
        {tab === "summary" && (
          <>
            <p className="muted">A compact brief of this session: the goal, what was asked recently, how it ended, and your notes. It is what a fresh session starts from. Check it for passwords or keys and edit it freely.</p>
            {summary === null ? <p className="muted">Writing the summary…</p> : (
              <>
                <textarea className="sp-summary" rows={14} value={summary} onChange={(e) => setSummary(e.target.value)} aria-label="Summary" />
                <div className="confirm-actions">
                  <span className="muted">{summary.length.toLocaleString()} characters · about {Math.round(summary.length / 4).toLocaleString()} tokens</span>
                  <button type="button" className="ghost" onClick={() => writeSummary()}>Write it again</button>
                  <button type="button" className="primary" onClick={() => navigator.clipboard.writeText(summary).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })}>{copied ? "Copied" : "Copy"}</button>
                </div>
              </>
            )}
          </>
        )}
        {tab === "files" && <FilesPanel id={id} />}
        {tab === "notes" && <EditPanel s={row} onSaved={() => { load(); writeSummary(); }} />}
      </section>
    </div>
  );
}
