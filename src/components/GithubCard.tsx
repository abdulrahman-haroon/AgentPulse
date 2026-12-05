import type { GithubSettings } from "../api";

export function GithubCard({ github, save }: { github: GithubSettings; save: (g: GithubSettings) => Promise<void> }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">GitHub stats</h2>
        <label className="switch">
          <input type="checkbox" role="switch" aria-label="GitHub stats" checked={github.enabled} onChange={(e) => save({ enabled: e.target.checked }).catch(() => {})} />
          <span aria-hidden="true" />
        </label>
      </div>
      <p className="muted">
        Lets the GitHub page run read-only <code>gh</code> queries (pull requests and issues) for the repositories behind your projects, using your own
        GitHub sign-in. Jharoka never sees your token. Off by default.
      </p>
    </section>
  );
}
