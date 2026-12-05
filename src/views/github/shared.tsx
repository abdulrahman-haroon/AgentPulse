import type { Provider } from "../../api";
import { ProviderTag } from "../../components/Agents";
import { duration } from "../../format";
import { isAi, type Classified, type Repo as RepoData } from "../../githubStats";

export const AGENT_NAME: Record<string, string> = { claude: "Claude", codex: "Codex", copilot: "Copilot" };
export const hours = (h: number | null) => (h === null ? "—" : duration(h * 3_600_000));
export const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v)}%`);

export type View = {
  repos: RepoData[];
  all: Classified[];
  prs: Classified[];
  range: number;
  now: number;
};

export function why(p: Classified) {
  const agent = AGENT_NAME[p.by ?? ""] ?? "an agent";
  if (p.origin === "likely") return `Opened while a ${agent} session was running in this project`;
  switch (p.signal) {
    case "author": return `Opened by ${agent}'s own GitHub account`;
    case "branch": return `Branch is named ${p.head}`;
    case "footer": return `Description says it was generated with ${agent}`;
    case "co-author": return `A commit credits ${agent} as co-author`;
    case "label": return `Labeled “${p.by}”`;
    default: return "";
  }
}

export function AgentTag({ by }: { by: string | null }) {
  return by && AGENT_NAME[by] ? <ProviderTag provider={by as Provider} /> : null;
}

export function Repo({ name, profile }: { name: string; profile?: string | null }) {
  const [owner, repo] = name.split("/");
  return (
    <span className="gh-repo-name" title={name}>
      <span className="gh-repo-text"><span className="gh-owner">{owner}/</span>{repo}</span>
      {profile && <span className="gh-profile" title="The SSH profile this project is cloned through">{profile}</span>}
    </span>
  );
}

export const profileOf = (repos: RepoData[], repo: string) => repos.find((r) => r.repo === repo)?.profile;

export function PrRow({ p, profile, onOpen }: { p: Classified; profile?: string | null; onOpen: (p: Classified) => void }) {
  const ai = isAi(p);
  return (
    <li>
      <button type="button" className="gh-pr-btn" onClick={() => onOpen(p)} aria-label={`Open pull request ${p.number}: ${p.title}`}>
      <div className="gh-pr-main">
        <span className="gh-pr-title"><span className="gh-num">#{p.number}</span> {p.title}</span>
        <span className="gh-pr-meta">
          {ai ? (
            <>
              <AgentTag by={p.by} />
              <span className={`gh-sure gh-sure-${p.origin}`}>{p.origin === "marked" ? "Confirmed" : "Likely"}</span>
              <span>{why(p)}</span>
            </>
          ) : (
            <span>{p.origin === "bot" ? `Bot: ${p.author}` : `By ${p.author}`}</span>
          )}
        </span>
        <span className="gh-pr-meta"><Repo name={p.repo} profile={profile} /><span>{duration(Date.now() - Date.parse(p.created))} ago</span><span className="gh-add">+{p.additions}</span><span className="gh-del">−{p.deletions}</span></span>
      </div>
      <span className={`badge gh-state-${p.state}`}>{p.state}</span>
      </button>
    </li>
  );
}
