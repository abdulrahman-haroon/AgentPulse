export type Pr = {
  number: number; title: string; url: string; state: "open" | "merged" | "closed"; draft: boolean; author: string; bot: boolean; head: string;
  created: string; merged: string | null; closed: string | null; additions: number; deletions: number; files: number; agent: string | null; signal: string | null;
};
export type Issue = { number: number; title: string; state: "open" | "closed"; author: string; created: string; closed: string | null };
export type Repo = { repo: string; project: string; prs: Pr[]; issues: Issue[]; error: string | null; account: string | null; profile: string | null; login: string | null; connect: boolean; last_pr: string | null; note: string | null; attribution_incomplete: boolean };
export type Profile = { alias: string; login: string | null; connected: boolean };
export type Session = { project: string; started: string; last_active: string; provider: string };

export type Origin = "marked" | "likely" | "human" | "bot";
export type Classified = Pr & { repo: string; origin: Origin; by: string | null };

export const repoAccount = (repo: Repo, active: string | null) => repo.account ?? (repo.error ? repo.login : active);
export const filterReposByAccount = (repos: Repo[], active: string | null, account: string | null) =>
  account === null ? repos : repos.filter((repo) => repoAccount(repo, active)?.toLowerCase() === account.toLowerCase());

const MINUTE = 60_000;
const HOUR = 3_600_000;
const AFTER_SESSION = 45 * MINUTE;

export function classify(repos: Repo[], sessions: Session[]): Classified[] {
  const out: Classified[] = [];
  for (const r of repos) {
    const mine = sessions.filter((s) => s.project === r.project);
    for (const pr of r.prs) {
      if (pr.agent) {
        out.push({ ...pr, repo: r.repo, origin: "marked", by: pr.agent });
        continue;
      }
      if (pr.bot) {
        out.push({ ...pr, repo: r.repo, origin: "bot", by: null });
        continue;
      }
      const at = Date.parse(pr.created);
      const near = mine
        .filter((s) => at >= Date.parse(s.started) && at <= Date.parse(s.last_active) + AFTER_SESSION)
        .sort((a, b) => Date.parse(b.last_active) - Date.parse(a.last_active))[0];
      out.push({ ...pr, repo: r.repo, origin: near ? "likely" : "human", by: near?.provider ?? null });
    }
  }
  return out;
}

export const isAi = (p: Classified) => p.origin === "marked" || p.origin === "likely";

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export type Cohort = { count: number; merged: number; closed: number; open: number; mergeRate: number | null; hoursToMerge: number | null; lines: number | null };

export function cohort(prs: Classified[]): Cohort {
  const merged = prs.filter((p) => p.state === "merged");
  const closed = prs.filter((p) => p.state === "closed").length;
  const resolved = merged.length + closed;
  return {
    count: prs.length,
    merged: merged.length,
    closed,
    open: prs.length - resolved,
    mergeRate: resolved > 0 ? (merged.length / resolved) * 100 : null,
    hoursToMerge: median(merged.map((p) => (Date.parse(p.merged!) - Date.parse(p.created)) / HOUR)),
    lines: median(prs.map((p) => p.additions + p.deletions)),
  };
}

export function byAgent(prs: Classified[]) {
  const agents = [...new Set(prs.filter(isAi).map((p) => p.by ?? "unknown"))];
  return agents.map((a) => ({ agent: a, ...cohort(prs.filter((p) => isAi(p) && (p.by ?? "unknown") === a)) })).sort((x, y) => y.count - x.count);
}

const weekStart = (iso: string) => {
  const d = new Date(iso);
  const day = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
};

export function weekly(prs: Classified[], weeks: number, now: number) {
  const starts: string[] = [];
  const first = Date.parse(weekStart(new Date(now).toISOString()));
  for (let i = weeks - 1; i >= 0; i--) starts.push(new Date(first - i * 7 * 86_400_000).toISOString().slice(0, 10));
  return starts.map((week) => {
    const inWeek = prs.filter((p) => weekStart(p.created) === week);
    return { week, ai: inWeek.filter(isAi).length, human: inWeek.filter((p) => p.origin === "human").length, bot: inWeek.filter((p) => p.origin === "bot").length };
  });
}

export function issueStats(issues: Issue[]) {
  const closed = issues.filter((i) => i.state === "closed" && i.closed);
  return { opened: issues.length, closed: closed.length, open: issues.length - closed.length, daysToClose: median(closed.map((i) => (Date.parse(i.closed!) - Date.parse(i.created)) / 86_400_000)) };
}

export const within = <T extends { created: string }>(list: T[], days: number, now: number) => list.filter((x) => {
  const age = now - Date.parse(x.created);
  return age >= 0 && age <= days * 86_400_000;
});

export function activityByRepo(repos: Repo[], days: number, now: number) {
  return repos.filter((r) => !r.error).map((r) => ({ repo: r.repo, prs: within(r.prs, days, now).length, issues: within(r.issues, days, now).length }));
}
