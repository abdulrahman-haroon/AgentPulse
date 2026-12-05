import { AlertIcon, CheckIcon, SpinIcon } from "../../components/Icons";
import type { GithubStats } from "../../api";
import { Repo } from "./shared";

type Props = { stats: GithubStats; allAccounts: boolean; loading: boolean; connectedFor: string | null; waiting: boolean; onAllAccounts: (on: boolean) => void; onConnect: (login: string | null) => void };

export function Accounts({ stats, allAccounts, loading, connectedFor, waiting, onAllAccounts, onConnect }: Props) {
  const direct = stats.repos.filter((r) => !r.profile);
  return (
    <>
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Use all my signed-in accounts</h2>
          <label className="switch">
            <input type="checkbox" role="switch" aria-label="Use all my signed-in GitHub accounts" disabled={loading} checked={allAccounts} onChange={(e) => onAllAccounts(e.target.checked)} />
            <span aria-hidden="true" />
          </label>
        </div>
        <p className="muted">
          Your SSH profiles (the names in <code>git@personal:…</code>) are different GitHub accounts. When this is on, Jharoka asks SSH which GitHub user each profile is and reads that profile's repositories with that account's GitHub CLI sign-in. Read-only; no token is saved.
        </p>
      </section>

      <section className="card">
        <h2 className="card-title">Your SSH profiles</h2>
        {stats.profiles.length === 0 ? (
          <p className="muted">No SSH profiles found in your projects. Repositories cloned straight from github.com use the GitHub CLI's active account.</p>
        ) : (
          <ul className="gh-profiles">
            {stats.profiles.map((p) => {
              const list = stats.repos.filter((r) => r.profile === p.alias);
              const bad = list.filter((r) => r.error).length;
              return (
                <li key={p.alias}>
                  <span className="gh-profile gh-profile-big">{p.alias}</span>
                  <span className="gh-profile-user">
                    {p.login ? <>signs in as <strong>{p.login}</strong></> : <span className="muted">SSH couldn't tell which GitHub user this is (the key may need your ssh-agent)</span>}
                  </span>
                  <span className="gh-profile-state">
                    {p.connected ? <span className="gh-ok"><CheckIcon /> Connected</span> : p.login ? <span className="gh-bad"><AlertIcon /> Not connected</span> : null}
                  </span>
                  <span className="muted gh-profile-count">{list.length} repo{list.length === 1 ? "" : "s"}{bad > 0 ? ` · ${bad} unreadable` : ""}</span>
                  {!p.connected && p.login && <button type="button" className="primary" onClick={() => onConnect(p.login)}>Connect {p.login}</button>}
                </li>
              );
            })}
          </ul>
        )}
        {connectedFor && (
          <div className="gh-wait" role="status" aria-live="polite">
            {waiting ? <span className="gh-loader-spin"><SpinIcon size={20} /></span> : <span className="gh-ok"><CheckIcon /></span>}
            <div>
              <strong>{waiting ? `Waiting for you to sign in as ${connectedFor}…` : "Sign-in window closed"}</strong>
              <p className="muted">
                {waiting
                  ? <>A terminal opened. Press Enter to open the browser, paste the one-time code, and approve while signed in to GitHub as <strong>{connectedFor}</strong>. This page continues by itself when it's done.</>
                  : "If the account was added, the profile above shows Connected after a refresh."}
              </p>
            </div>
          </div>
        )}
        {direct.length > 0 && <p className="footnote">{direct.length} repositor{direct.length === 1 ? "y is" : "ies are"} cloned straight from github.com and use the GitHub CLI's active account: <Repo name={direct[0].repo} />{direct.length > 1 ? ` and ${direct.length - 1} more` : ""}.</p>}
      </section>

      <section className="card">
        <h2 className="card-title">GitHub CLI accounts</h2>
        <p className="muted">The GitHub CLI keeps every account you sign in with. The newest sign-in becomes its primary one. Jharoka does not depend on that: it reads each repository with the account its SSH profile belongs to.</p>
        {stats.signed_in.length === 0 ? <p className="muted">None signed in.</p> : (
          <ul className="gh-cli">{stats.signed_in.map((a) => <li key={a}><CheckIcon /> {a}{a === stats.active && <span className="gh-primary" title="The account the GitHub CLI uses when no other is chosen">Primary in GitHub CLI</span>}</li>)}</ul>
        )}
        <div className="composer-buttons"><button type="button" className="ghost" onClick={() => onConnect(null)}>Add another account…</button></div>
      </section>
    </>
  );
}
