import { useState } from "react";
import { calibrateClaude } from "../api";

const percent = (v: string) => (v.trim() === "" ? null : Number(v));

export function CalibrateClaude({ calibrated, onDone }: { calibrated: boolean; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [five, setFive] = useState("");
  const [week, setWeek] = useState("");
  const [resets, setResets] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await calibrateClaude(percent(five), percent(week), resets ? new Date(resets).toISOString() : null);
      setOpen(false);
      onDone();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  if (!open) return <button type="button" className="link-btn" onClick={() => setOpen(true)}>{calibrated ? "Recalibrate Claude" : "Match Claude's own numbers"}</button>;
  return (
    <div className="calibrate">
      <p className="muted">
        Run <code>/usage</code> in Claude Code (or open Settings → Usage on claude.ai) and type what it shows right now.
        Jharoka turns it into a budget and keeps counting from your logs. Fill in only what you want to match.
      </p>
      <div className="calibrate-fields">
        <label>5-hour used (%)<input className="text" type="number" min={1} max={100} inputMode="numeric" value={five} onChange={(e) => setFive(e.target.value)} /></label>
        <label>Weekly used (%)<input className="text" type="number" min={1} max={100} inputMode="numeric" value={week} onChange={(e) => setWeek(e.target.value)} /></label>
        <label>Weekly limit resets<input className="text" type="datetime-local" value={resets} onChange={(e) => setResets(e.target.value)} /></label>
      </div>
      {error && <p className="reply-error" role="alert">{error}</p>}
      <div className="composer-buttons">
        <button type="button" className="primary" disabled={busy || (!five && !week)} onClick={save}>Save</button>
        <button type="button" className="ghost" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
