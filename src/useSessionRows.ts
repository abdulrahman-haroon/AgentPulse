import { useEffect, useState } from "react";
import { sessionHistory, type SessionRow } from "./api";

export function useSessionRows() {
  const [rows, setRows] = useState<SessionRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    sessionHistory().then(setRows).catch((e) => setError(String(e)));
  }, []);
  return { rows, error };
}

export const withinDays = <T extends { last_active: string }>(rows: T[], days: number) => rows.filter((r) => {
  const age = Date.now() - Date.parse(r.last_active);
  return age >= 0 && age <= days * 86_400_000;
});
