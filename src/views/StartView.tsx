import { useState } from "react";
import { startProject, startPrompt, type StartAgent, type StartAnswers } from "../api";
import { CheckIcon } from "../components/Icons";

const PLATFORMS = [
  ["web", "Web app"], ["desktop", "Desktop"], ["mobile", "Mobile"], ["api", "API"], ["cli", "CLI tool"], ["library", "Library"],
] as const;
const EXTRAS = [
  ["ci", "CI/CD"], ["tests", "Tests"], ["release", "Release pipeline"], ["security", "Security policy"], ["notes", "Project notes"],
] as const;
const AGENTS: [StartAgent, string, string][] = [
  ["claude", "Claude Code", "Anthropic"],
  ["codex", "Codex", "OpenAI"],
  ["copilot", "Copilot CLI", "GitHub"],
];
const STEPS = [
  ["Interview", "Confirms what you told us, asks only what is missing."],
  ["Research", "Checks current versions and official docs. Every choice cites a source and a date."],
  ["Propose", "Offers 2 or 3 designs with honest trade-offs. You pick one."],
  ["Scaffold", "Creates the repo, tests, lint and CI with pinned versions."],
  ["Record", "Writes why each choice was made into a blueprint every agent keeps current."],
];

function toggle(list: string[], item: string) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

function Pill({ type, name, checked, onChange, children }: { type: "checkbox" | "radio"; name: string; checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className="pill">
      <input type={type} name={name} className="sr-only" checked={checked} onChange={onChange} />
      <span>{checked && <CheckIcon size={13} />}{children}</span>
    </label>
  );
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
  const checks = [
    ["Idea", idea.trim().length >= 10],
    ["Platform", platforms.length > 0],
    ["Folder", folder.trim().length > 0],
  ] as const;
  const ready = checks.every((c) => c[1]);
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
      () => "Prompt copied. Paste it into any agent, opened in an empty folder.",
    );

  return (
    <form className="start" onSubmit={(e) => e.preventDefault()}>
      <div className="start-main">
        <section className="card start-step">
          <header><span className="step-no">1</span><h2>What are you building?</h2></header>
          <textarea rows={3} maxLength={1000} value={idea} onChange={(e) => setIdea(e.target.value)} aria-label="Your idea" placeholder="One or two sentences: who uses it, and what they do with it." />
          <span className="field-hint">{idea.trim().length < 10 ? "A sentence or two is enough." : `${idea.length} / 1000`}</span>
        </section>

        <section className="card start-step">
          <header><span className="step-no">2</span><h2>Where will it run?</h2></header>
          <div className="pills" role="group" aria-label="Platform">
            {PLATFORMS.map(([id, name]) => (
              <Pill key={id} type="checkbox" name="platform" checked={platforms.includes(id)} onChange={() => setPlatforms(toggle(platforms, id))}>{name}</Pill>
            ))}
          </div>
          <label className="field-label" htmlFor="experience">What do you already know? <span className="muted">Optional, helps tailor suggestions</span></label>
          <textarea id="experience" rows={2} maxLength={500} value={experience} onChange={(e) => setExperience(e.target.value)} placeholder="For example: strong backend, new to mobile." />
        </section>

        <section className="card start-step">
          <header><span className="step-no">3</span><h2>What should be set up?</h2></header>
          <div className="pills" role="group" aria-label="Extras">
            {EXTRAS.map(([id, name]) => (
              <Pill key={id} type="checkbox" name="extra" checked={extras.includes(id)} onChange={() => setExtras(toggle(extras, id))}>{name}</Pill>
            ))}
          </div>
        </section>

        <section className="card start-step">
          <header><span className="step-no">4</span><h2>Where, and who builds it?</h2></header>
          <label className="field-label" htmlFor="folder">New folder</label>
          <input id="folder" className="text" type="text" value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="C:\path\to\new-project" spellCheck={false} />
          <span className="field-hint">It must not exist yet, or be empty.</span>
          <div className="agent-cards" role="radiogroup" aria-label="Agent">
            {AGENTS.map(([id, name, maker]) => (
              <label key={id} className={`agent-card ${agent === id ? "agent-card-on" : ""}`}>
                <input type="radio" name="agent" className="sr-only" checked={agent === id} onChange={() => setAgent(id)} />
                <span className="agent-card-name">{name}</span>
                <span className="muted">{maker}</span>
              </label>
            ))}
          </div>
        </section>
      </div>

      <aside className="start-side">
        <section className="card">
          <h2 className="card-title">What happens next</h2>
          <ol className="timeline">
            {STEPS.map(([title, text], i) => (
              <li key={title}><span className="tl-dot">{i + 1}</span><div><strong>{title}</strong><p className="muted">{text}</p></div></li>
            ))}
          </ol>
          <p className="field-hint">Jharoka makes no AI calls itself. Your agent does the work, on your own subscription, and asks before running anything.</p>
        </section>

        <section className="card start-go">
          <ul className="readiness" aria-label="What is still missing">
            {checks.map(([name, ok]) => (
              <li key={name} className={ok ? "ready-yes" : ""}><span className="ready-mark">{ok ? <CheckIcon size={12} /> : null}</span>{name}</li>
            ))}
          </ul>
          {message && <p className={message.ok ? "callout" : "callout callout-error"} role={message.ok ? "status" : "alert"}>{message.text}</p>}
          {confirming ? (
            <div className="callout" role="alert">
              <p>This creates <strong>{folder}</strong> and opens {label} in a new window.</p>
              <div className="composer-buttons">
                <button type="button" className="primary" disabled={busy} onClick={() => run(() => startProject(answers, folder, agent), (p) => `Started ${label} in ${p}.`)}>Create and start</button>
                <button type="button" className="ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <div className="go-buttons">
              <button type="button" className="primary go-main" disabled={!ready || busy} onClick={() => setConfirming(true)}>Start with {label}</button>
              <button type="button" className="ghost" disabled={!checks[0][1] || !checks[1][1] || busy} onClick={copy}>Copy prompt instead</button>
            </div>
          )}
        </section>
      </aside>
    </form>
  );
}
