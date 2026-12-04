import type { Dashboard } from "../api";
import { since } from "../format";

export function ClaudeLimitNote({ data }: { data: Dashboard }) {
  const claude = data.sessions.filter((s) => s.provider === "claude");
  if (claude.length === 0 || data.limits.some((l) => l.provider === "claude")) return null;
  const note = data.claude_status;
  const extensionOnly = claude.every((s) => s.entrypoint.includes("vscode"));

  let text: string;
  if (!note && extensionOnly) {
    text = "Your Claude sessions run in the VS Code extension, which does not run the status line, so Claude never reports plan usage there. Use Claude Code in a terminal and the 5-hour and weekly bars appear.";
  } else if (!note) {
    text = "Nothing received yet. Connect the status line in Settings, then send a message in a terminal Claude Code session.";
  } else {
    text = `Claude Code ran the status line${note.seen_at ? ` ${since(note.seen_at)} ago` : ""} but did not send plan usage. It only shares it for Pro and Max subscriptions, not API keys, after the first reply of a session.`;
  }
  return (
    <p className="limit-note">
      <strong>Claude plan usage:</strong> {text}
    </p>
  );
}
