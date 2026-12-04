import type { Dashboard } from "../api";
import { since } from "../format";
import { AlertIcon } from "./Icons";

export function ClaudeLimitNote({ data, statusLineOn, onSettings }: { data: Dashboard; statusLineOn: boolean; onSettings: () => void }) {
  const claude = data.sessions.filter((s) => s.provider === "claude");
  if (claude.length === 0 || data.limits.some((l) => l.provider === "claude")) return null;
  const note = data.claude_status;
  const extensionOnly = claude.every((s) => s.entrypoint.includes("vscode"));

  let text: string;
  let action = false;
  if (!statusLineOn) {
    text = "The status line is not connected, so Claude's 5-hour and weekly usage can't be shown.";
    action = true;
  } else if (!note && extensionOnly) {
    text = "The status line is connected, but your Claude sessions run in the VS Code extension, which never runs it. Use Claude Code in a terminal and the bars appear.";
  } else if (!note) {
    text = "The status line is connected. Send a message in a terminal Claude Code session and the bars appear.";
  } else {
    text = `Claude Code ran the status line${note.seen_at ? ` ${since(note.seen_at)} ago` : ""} but sent no plan usage. It only shares it for Pro and Max subscriptions, not API keys, after the first reply of a session.`;
  }
  return (
    <div className="attention-item" role="note">
      <AlertIcon size={16} />
      <span className="attention-text"><strong>Claude plan usage unavailable.</strong> {text}</span>
      {action && <button type="button" className="primary" onClick={onSettings}>Open settings</button>}
    </div>
  );
}
