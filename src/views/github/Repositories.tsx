import { isAi } from "../../githubStats";
import { duration } from "../../format";
import { Repo, type View } from "./shared";

export function Repositories({ v }: { v: View }) {
  const rows = v.repos
    .map((r) => {
      const list = v.prs.filter((p) => p.repo === r.repo);
      return { r, count: list.length, share: list.length ? (list.filter(isAi).length / list.length) * 100 : 0 };
    })
    .sort((a, b) => Number(!!a.r.error) - Number(!!b.r.error) || b.count - a.count || a.r.repo.localeCompare(b.r.repo));
  return (
    <section className="card">
      <table className="bp-table gh-table">
        <thead><tr><th>Repository</th><th>Read as</th><th>PRs</th><th>With agents</th><th>Issues</th><th>Newest PR</th></tr></thead>
        <tbody>
          {rows.map(({ r, count, share }) => (
            <tr key={r.repo} className={r.error ? "gh-row-bad" : ""}>
              <td><Repo name={r.repo} profile={r.profile} /></td>
              <td>{r.error ? <span className="gh-bad">{r.error}</span> : <>{r.account ?? "default account"}{r.note && <span className="gh-note">{r.note}</span>}</>}</td>
              <td>{r.error ? "—" : count}</td>
              <td>{r.error || !count ? "—" : `${Math.round(share)}%`}</td>
              <td>{r.error ? "—" : r.issues.length}</td>
              <td>{r.error ? "—" : count ? "in this period" : r.last_pr ? `${duration(v.now - Date.parse(r.last_pr))} ago` : "never"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
