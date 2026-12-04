import { useEffect, useState } from "react";
import { mapCancel, mapProject, mapPrompt, mapTarget, type StartAgent } from "../api";
import { SpinIcon } from "./Icons";

const AGENTS: [StartAgent, string, string][] = [["claude", "Claude Code", "Anthropic"], ["codex", "Codex", "OpenAI"], ["copilot", "Copilot CLI", "GitHub"]];
const KEY = (project: string) => `agentpulse.mapping.${project}`;

function elapsed(since: number) {
  const s = Math.max(0, Math.round((Date.now() - since) / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

export function MapRepo({ project, mapping, onChanged }: { project: string; mapping: boolean; onChanged: () => void }) {
  const [agent, setAgent] = useState<StartAgent>("claude");
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [, tick] = useState(0);
  const label = AGENTS.find((a) => a[0] === agent)![1];
  const stored = Number(localStorage.getItem(KEY(project))) || null;
  const startedAt = stored && Date.now() - stored < 6 * 3_600_000 ? stored : null;

  useEffect(() => {
    if (!mapping) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [mapping]);

  const guard = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await work();
    } catch (e) {
      setMessage({ ok: false, text: String(e) });
    } finally {
      setBusy(false);
    }
  };

  const review = () => guard(async () => setTarget(await mapTarget(project)));
  const start = () =>
    guard(async () => {
      await mapProject(project, agent);
      localStorage.setItem(KEY(project), String(Date.now()));
      setTarget(null);
      onChanged();
    });
  const stop = () =>
    guard(async () => {
      await mapCancel(project);
      localStorage.removeItem(KEY(project));
      onChanged();
    });
  const copy = () =>
    guard(async () => {
      await navigator.clipboard.writeText(await mapPrompt());
      setMessage({ ok: true, text: "Prompt copied. Paste it into any agent opened in this project's folder." });
    });

  if (mapping) {
    return (
      <section className="card map-card map-running" aria-live="polite">
        <div className="map-running-head">
          <span className="map-spin"><SpinIcon size={18} /></span>
          <div>
            <h3 className="card-title">An agent is mapping this repo</h3>
            <p className="muted">It reads the code without changing it, then writes <code>blueprint/</code>. This page updates by itself when it finishes{startedAt ? ` (running for ${elapsed(startedAt)})` : ""}.</p>
          </div>
        </div>
        <div className="map-bar" aria-hidden="true"><span /></div>
        {message && <p className={message.ok ? "callout" : "callout callout-error"} role="alert">{message.text}</p>}
        <div className="composer-buttons">
          <button type="button" className="ghost" disabled={busy} onClick={onChanged}>Check now</button>
          <button type="button" className="ghost" disabled={busy} onClick={stop}>It stopped: reset</button>
        </div>
      </section>
    );
  }

  return (
    <section className="card map-card">
      <div className="map-head">
        <div>
          <h3 className="card-title">Map this repo</h3>
          <p className="muted">Let your agent read this project and write a diagram, a stack table and decision records into <code>blueprint/</code>. Jharoka makes no AI calls itself; the agent runs on your own subscription.</p>
        </div>
      </div>
      <div className="agent-cards" role="radiogroup" aria-label="Agent">
        {AGENTS.map(([id, name, maker]) => (
          <label key={id} className={`agent-card ${agent === id ? "agent-card-on" : ""}`}>
            <input type="radio" name={`map-agent-${project}`} className="sr-only" checked={agent === id} onChange={() => setAgent(id)} />
            <span className="agent-card-name">{name}</span>
            <span className="muted">{maker}</span>
          </label>
        ))}
      </div>
      {message && <p className={message.ok ? "callout" : "callout callout-error"} role={message.ok ? "status" : "alert"}>{message.text}</p>}
      {target ? (
        <div className="callout" role="alert">
          <p>{label} opens in a new window in <strong>{target}</strong>. It may add a <code>blueprint/</code> folder and asks before running anything.</p>
          <div className="composer-buttons">
            <button type="button" className="primary" disabled={busy} onClick={start}>Start mapping</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => setTarget(null)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="composer-buttons">
          <button type="button" className="primary" disabled={busy} onClick={review}>Map with {label}</button>
          <button type="button" className="ghost" disabled={busy} onClick={copy}>Copy prompt instead</button>
        </div>
      )}
    </section>
  );
}
