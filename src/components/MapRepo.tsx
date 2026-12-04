import { useState } from "react";
import { mapProject, mapPrompt, mapTarget, type StartAgent } from "../api";

const AGENTS: [StartAgent, string][] = [["claude", "Claude Code"], ["codex", "Codex"], ["copilot", "Copilot"]];

export function MapRepo({ project }: { project: string }) {
  const [agent, setAgent] = useState<StartAgent>("claude");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const label = AGENTS.find((a) => a[0] === agent)![1];

  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ ok: true, text: await work() });
    } catch (e) {
      setMessage({ ok: false, text: String(e) });
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };

  const review = async () => {
    setMessage(null);
    try {
      setConfirming(await mapTarget(project));
    } catch (e) {
      setMessage({ ok: false, text: String(e) });
    }
  };

  return (
    <section className="card map-repo">
      <h3 className="card-title">Map this repo</h3>
      <p className="muted">
        This project has no blueprint yet. Pick an agent: it reads the code, without changing it, and writes a diagram, a stack table and decision records into <code>blueprint/</code>. Jharoka makes no AI calls itself; the agent runs on your own subscription.
      </p>
      <div className="start-choices">
        {AGENTS.map(([id, name]) => (
          <label key={id} className="check-row"><input type="radio" name={`map-agent-${project}`} checked={agent === id} onChange={() => setAgent(id)} />{name}</label>
        ))}
      </div>
      {message && <p className={message.ok ? "callout" : "callout callout-error"} role={message.ok ? "status" : "alert"}>{message.text}</p>}
      {confirming ? (
        <div className="callout" role="alert">
          <p>{label} opens in a new window in <strong>{confirming}</strong> and may add a <code>blueprint/</code> folder. It asks before running anything.</p>
          <div className="composer-buttons">
            <button type="button" className="primary" disabled={busy} onClick={() => run(async () => `Started ${label} in ${await mapProject(project, agent)}. The blueprint shows here once it is written.`)}>Map with {label}</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => setConfirming(null)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="composer-buttons">
          <button type="button" className="primary" disabled={busy} onClick={review}>Map with {label}</button>
          <button type="button" className="ghost" disabled={busy} onClick={() => run(async () => { await navigator.clipboard.writeText(await mapPrompt()); return "Prompt copied. Paste it into any agent, opened in this project's folder."; })}>Copy prompt</button>
        </div>
      )}
    </section>
  );
}
