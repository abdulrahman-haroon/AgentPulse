// GitHub page maths: which PRs count as agent-made, merge rate, time to merge, weekly buckets.
// Run: node scripts/test-github-stats.mjs  (Node 22.18+ reads the .ts file directly)
import assert from "node:assert";
import { byAgent, classify, cohort, issueStats, median, weekly, within } from "../src/githubStats.ts";

const pr = (o) => ({ number: 1, title: "t", url: "", state: "merged", draft: false, author: "me", bot: false, head: "x", created: "2026-06-10T10:00:00Z", merged: "2026-06-10T12:00:00Z", closed: null, additions: 10, deletions: 5, files: 1, agent: null, signal: null, ...o });
const repos = [{ repo: "a/b", project: "b", issues: [], error: null, prs: [
  pr({ number: 1, agent: "claude", signal: "branch" }),
  pr({ number: 2, created: "2026-06-11T10:30:00Z", merged: "2026-06-11T14:30:00Z" }),
  pr({ number: 3, created: "2026-06-20T10:00:00Z", state: "closed", merged: null }),
  pr({ number: 4, bot: true, author: "dependabot" }),
  pr({ number: 5, created: "2026-06-12T09:00:00Z", state: "open", merged: null }),
] }];
const sessions = [{ project: "b", started: "2026-06-11T09:00:00Z", last_active: "2026-06-11T10:00:00Z", provider: "codex" }, { project: "other", started: "2026-06-12T08:00:00Z", last_active: "2026-06-12T09:00:00Z", provider: "claude" }];

const all = classify(repos, sessions);
assert.deepEqual(all.map((p) => [p.number, p.origin, p.by]), [[1, "marked", "claude"], [2, "likely", "codex"], [3, "human", null], [4, "bot", null], [5, "human", null]]);

const human = cohort(all.filter((p) => p.origin === "human"));
assert.deepEqual([human.count, human.merged, human.closed, human.open, human.mergeRate], [2, 0, 1, 1, 0]);
const ai = cohort(all.filter((p) => p.origin === "marked" || p.origin === "likely"));
assert.deepEqual([ai.mergeRate, ai.hoursToMerge, ai.lines], [100, 3, 15]);
assert.equal(cohort([]).mergeRate, null);
assert.deepEqual(byAgent(all).map((a) => a.agent).sort(), ["claude", "codex"]);
assert.equal(median([3, 1, 2]), 2);
assert.equal(median([1, 2, 3, 4]), 2.5);
assert.equal(median([]), null);

const w = weekly(all, 3, Date.parse("2026-06-18T12:00:00Z"));
assert.deepEqual(w.map((x) => x.week), ["2026-06-01", "2026-06-08", "2026-06-15"]);
assert.deepEqual([w[1].ai, w[1].human, w[1].bot, w[2].human], [2, 1, 1, 1]);
assert.equal(within(all, 7, Date.parse("2026-06-21T00:00:00Z")).length, 1);

const issues = issueStats([{ number: 1, title: "a", state: "closed", author: "u", created: "2026-06-01T00:00:00Z", closed: "2026-06-03T00:00:00Z" }, { number: 2, title: "b", state: "open", author: "u", created: "2026-06-01T00:00:00Z", closed: null }]);
assert.deepEqual([issues.opened, issues.closed, issues.open, issues.daysToClose], [2, 1, 1, 2]);
console.log("github stats ok");
