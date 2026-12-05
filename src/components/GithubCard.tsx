import type { GithubSettings } from "../api";

export function GithubCard({ github, save }: { github: GithubSettings; save: (g: GithubSettings) => Promise<void> }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">GitHub stats</h2>
        <label className="switch">
          <input type="checkbox" role="switch" aria-label="GitHub stats" checked={github.enabled} onChange={(e) => save({ ...github, enabled: e.target.checked }).catch(() => {})} />
          <span aria-hidden="true" />
        </label>
      </div>
      <p className="muted">
        Lets the GitHub page run read-only <code>gh</code> queries (including PR descriptions and commit messages) for the repositories behind your projects, using the sign-in the
        GitHub CLI already has. On request, it can also show bounded pull request diffs in the main window. Off by default.
      </p>
      <div className="card-head">
        <h3 className="card-subtitle">Use my other signed-in accounts too</h3>
        <label className="switch">
          <input type="checkbox" role="switch" aria-label="Use my other signed-in GitHub accounts" disabled={!github.enabled} checked={github.all_accounts} onChange={(e) => save({ ...github, all_accounts: e.target.checked }).catch(() => {})} />
          <span aria-hidden="true" />
        </label>
      </div>
      <p className="muted">
        For a repository the active account can't see, Jharoka asks the GitHub CLI for another signed-in account's token and uses it for that one read-only
        request. The token stays in memory for the request: it is never saved, logged or shown.
      </p>
    </section>
  );
}
