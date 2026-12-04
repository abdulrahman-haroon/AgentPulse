import { useEffect, useState } from "react";
import { sessionHistory, type Dashboard, type SessionRow } from "./api";
import type { GraphSession } from "./components/Graph";

export function useGraphSessions(data: Dashboard | null, project?: string) {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    sessionHistory().then(setRows).catch((e) => setError(String(e)));
  }, []);

  const live = new Map(data?.sessions.map((s) => [s.id, s]));
  const sessions: GraphSession[] | null = rows
    ? rows
        .filter((r) => !r.marks.archived && (!project || r.project === project))
        .map((r) => ({ id: r.id, title: r.title, project: r.project, provider: r.provider, state: live.get(r.id)?.state, agents: live.get(r.id)?.agents }))
    : null;
  return { rows, sessions, error };
}
