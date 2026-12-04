import type { Session } from "../api";
import { since } from "../format";
import { AgentList, ProviderTag } from "./Agents";
import { StatusBadge } from "./StatusBadge";

export function RepoAgents({ sessions }: { sessions: Session[] }) {
  const now = Date.now();
  const live = sessions.filter((s) => s.state !== "idle");
  if (live.length === 0) {
    return (
      <section className="card">
        <h3 className="card-title">Agents in this repo</h3>
        <p className="muted">Nothing is running here right now.</p>
      </section>
    );
  }
  return (
    <section className="card">
      <h3 className="card-title">Agents in this repo</h3>
      <ul className="repo-agents">
        {live.map((s) => (
          <li key={s.id}>
            <div className="repo-agent-row">
              <ProviderTag provider={s.provider} />
              <StatusBadge state={s.state} />
              <span className="repo-agent-title" title={s.title}>{s.title}</span>
              <span className="muted">{since(s.state_since ?? s.last_active, now)}</span>
            </div>
            <AgentList agents={s.agents} total={s.agents_total} now={now} />
          </li>
        ))}
      </ul>
    </section>
  );
}
