import type { Dashboard } from "../api";
import { since } from "../format";

export function ClaudeLimitNote({ data }: { data: Dashboard }) {
  const hasClaude = data.sessions.some((s) => s.provider === "claude");
  if (!hasClaude || data.limits.some((l) => l.provider === "claude")) return null;
  const note = data.claude_status;
  if (!note) {
    return (
      <p className="limit-note">
        <strong>Claude plan usage:</strong> nothing received yet. Connect the status line in Settings, then send a message in any Claude Code session.
      </p>
    );
  }
  return (
    <p className="limit-note">
      <strong>Claude plan usage:</strong> Claude Code ran the status line{note.seen_at ? ` ${since(note.seen_at)} ago` : ""} but did not send plan usage.
      It only shares it for Pro and Max subscriptions (not API keys), after the first reply of a session.
    </p>
  );
}
