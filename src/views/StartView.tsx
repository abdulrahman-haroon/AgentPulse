import { useState } from "react";
import { startProject, startPrompt, type StartAgent, type StartAnswers } from "../api";

const PLATFORMS = [
  ["web", "Web"], ["desktop", "Desktop"], ["mobile", "Mobile"], ["api", "API"], ["cli", "CLI"], ["library", "Library"],
] as const;
const EXTRAS = [
  ["ci", "CI/CD"], ["tests", "Tests"], ["release", "Release pipeline"], ["security", "Security policy"], ["notes", "Project notes (blueprint)"],
] as const;
const AGENTS: [StartAgent, string][] = [["claude", "Claude Code"], ["codex", "Codex"], ["copilot", "Copilot"]];

function toggle(list: string[], item: string) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function StartView() {
  const [idea, setIdea] = useState("");
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [experience, setExperience] = useState("");
  const [extras, setExtras] = useState<string[]>(["ci", "tests", "notes"]);
  const [folder, setFolder] = useState("");
  const [agent, setAgent] = useState<StartAgent>("claude");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const answers: StartAnswers = { idea, platforms, experience, extras };
  const ready = idea.trim().length >= 10 && platforms.length > 0;
  const label = AGENTS.find((a) => a[0] === agent)![1];

  const run = async (work: () => Promise<string>, done: (r: string) => string) => {
    setBusy(true);
    setMessage(null);
    try {
      setMessage({ ok: true, text: done(await work()) });
    } catch (e) {
      setMessage({ ok: false, text: String(e) });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const copy = () =>
    run(
      async () => {
        const text = await startPrompt(answers);
        await navigator.clipboard.writeText(text);
        return text;
      },
      () => "Prompt copied. Paste it into any agent, in an empty folder.",
    );

  return (
    <form className="card start-form" onSubmit={(e) => e.preventDefault()}>
      <label className="start-field">
        <span className="card-title">What are you building?</span>
        <textarea rows={3} maxLength={1000} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder="One or two sentences: who uses it and what they do with it." />
      </label>

      <fieldset className="start-field">
        <legend className="card-title">Platform</legend>
        <div className="start-choices">
          {PLATFORMS.map(([id, name]) => (
            <label key={id} className="check-row"><input type="checkbox" checked={platforms.includes(id)} onChange={() => setPlatforms(toggle(platforms, id))} />{name}</label>
          ))}
        </div>
      </fieldset>

      <label className="start-field">
        <span className="card-title">Your experience</span>
        <textarea rows={2} maxLength={500} value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="For example: strong backend, new to mobile." />
      </label>

      <fieldset className="start-field">
        <legend className="card-title">Extras</legend>
        <div className="start-choices">
          {EXTRAS.map(([id, name]) => (
            <label key={id} className="check-row"><input type="checkbox" checked={extras.includes(id)} onChange={() => setExtras(toggle(extras, id))} />{name}</label>
          ))}
        </div>
      </fieldset>

      <label className="start-field">
        <span className="card-title">New folder</span>
        <input type="text" value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="C:\path\to\new-project" spellCheck={false} />
        <span className="muted">Must not exist yet, or be empty.</span>
      </label>

      <fieldset className="start-field">
        <legend className="card-title">Agent</legend>
        <div className="start-choices">
          {AGENTS.map(([id, name]) => (
            <label key={id} className="check-row"><input type="radio" name="agent" checked={agent === id} onChange={() => setAgent(id)} />{name}</label>
          ))}
        </div>
      </fieldset>

      {message && <p className={message.ok ? "callout" : "callout callout-error"} role={message.ok ? "status" : "alert"}>{message.text}</p>}

      {confirming ? (
        <div className="callout" role="alert">
          <p>This creates <strong>{folder}</strong> and opens {label} in a new window. {label} asks before running anything, as it always does.</p>
          <div className="composer-buttons">
            <button type="button" className="primary" disabled={busy} onClick={() => run(() => startProject(answers, folder, agent), (p) => `Started ${label} in ${p}.`)}>Create and start</button>
            <button type="button" className="ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="composer-buttons">
          <button type="button" className="primary" disabled={!ready || !folder.trim() || busy} onClick={() => setConfirming(true)}>Start with {label}</button>
          <button type="button" className="ghost" disabled={!ready || busy} onClick={copy}>Copy prompt</button>
        </div>
      )}
    </form>
  );
}
