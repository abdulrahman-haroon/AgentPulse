import type { PlanLimit } from "./api";

const HOUR = 3_600_000;

function windowStart(window: string, end: number): number | null {
  const n = /^(\d+)-(hour|day)/.exec(window);
  if (n) return end - Number(n[1]) * (n[2] === "hour" ? HOUR : 24 * HOUR);
  if (window.startsWith("Daily")) return end - 24 * HOUR;
  if (window.startsWith("Weekly")) return end - 7 * 24 * HOUR;
  if (window.startsWith("Monthly")) {
    const d = new Date(end);
    d.setUTCMonth(d.getUTCMonth() - 1);
    return d.getTime();
  }
  return null;
}

/**
 * When a limit fills up if usage keeps the average pace it had since its window began; null when
 * it resets first, or too little of the window (under 10 %) has passed to say.
 */
export function fullAt(l: Pick<PlanLimit, "window" | "used_percent" | "resets_at" | "as_of">, now: number): number | null {
  if (!l.resets_at || l.used_percent <= 0 || l.used_percent >= 100) return null;
  const end = Date.parse(l.resets_at);
  const start = windowStart(l.window, end);
  if (start === null) return null;
  const elapsed = (l.as_of ? Date.parse(l.as_of) : now) - start;
  if (!(elapsed >= (end - start) * 0.1)) return null;
  const full = start + (elapsed * 100) / l.used_percent;
  return full > now && full < end ? full : null;
}
