import { useState } from "react";
import { deleteSavedCopies, type HistorySettings } from "../api";

export function HistoryCard({ history, save }: { history: HistorySettings; save: (h: HistorySettings) => Promise<void> }) {
  const [status, setStatus] = useState("");
  const [confirming, setConfirming] = useState(false);
  const fail = (e: unknown) => setStatus(String(e));
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Keep history</h2>
        <label className="switch">
          <input
            type="checkbox"
            role="switch"
            aria-label="Keep history"
            checked={history.keep}
            onChange={(e) => {
              setStatus("");
              setConfirming(false);
              save({ keep: e.target.checked }).catch(fail);
            }}
          />
          <span aria-hidden="true" />
        </label>
      </div>
      <p className="muted">
        Agents delete old logs. While this is on, AgentPulse saves a copy of each conversation (your messages and the
        replies, not tool output) in its own folder, so you can still read and search it. The copies are not encrypted
        and may contain anything you pasted into a chat.
      </p>
      {!history.keep && (
        <div className="setup-actions">
          {confirming ? (
            <>
              <button
                className="danger"
                onClick={() => {
                  setConfirming(false);
                  deleteSavedCopies().then((n) => setStatus(`Deleted ${n} saved cop${n === 1 ? "y" : "ies"}.`), fail);
                }}
              >
                Delete for good
              </button>
              <button className="ghost" onClick={() => setConfirming(false)}>Cancel</button>
            </>
          ) : (
            <button className="ghost" onClick={() => setConfirming(true)}>Delete saved copies…</button>
          )}
        </div>
      )}
      {status && <p className="muted small" role="status">{status}</p>}
    </section>
  );
}
