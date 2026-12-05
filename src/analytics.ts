export type Row = { project: string; model: string; cost: number; tokens: number; requests: number; active_secs: number; title: string; last_active: string; provider: string };
export type Day = { date: string; cost: number };

export type ModelStat = { model: string; cost: number; tokens: number; sessions: number; perMTok: number };
export type Finding = { id: string; title: string; detail: string; saving: number };

const MIN_SAVING = 1;

export function modelStats(rows: Row[]): ModelStat[] {
  const map = new Map<string, ModelStat>();
  for (const r of rows) {
    if (r.cost <= 0 || !r.model) continue;
    const m = map.get(r.model) ?? { model: r.model, cost: 0, tokens: 0, sessions: 0, perMTok: 0 };
    m.cost += r.cost;
    m.tokens += r.tokens;
    m.sessions += 1;
    map.set(r.model, m);
  }
  return [...map.values()].map((m) => ({ ...m, perMTok: m.tokens > 0 ? (m.cost / m.tokens) * 1e6 : 0 })).sort((a, b) => b.cost - a.cost);
}

export function topSessions<T extends Row>(rows: T[], n: number): T[] {
  return [...rows].filter((r) => r.cost > 0).sort((a, b) => b.cost - a.cost).slice(0, n);
}

export function rates(rows: Row[]) {
  const priced = rows.filter((r) => r.cost > 0);
  const cost = priced.reduce((s, r) => s + r.cost, 0);
  const hours = priced.reduce((s, r) => s + r.active_secs, 0) / 3600;
  const requests = priced.reduce((s, r) => s + r.requests, 0);
  return { perSession: priced.length ? cost / priced.length : 0, perHour: hours > 0 ? cost / hours : 0, perRequest: requests ? cost / requests : 0 };
}

export function findings(rows: Row[]): Finding[] {
  const out: Finding[] = [];
  const stats = modelStats(rows).filter((m) => m.perMTok > 0);
  const cheapest = stats.length > 1 ? stats.reduce((a, b) => (a.perMTok <= b.perMTok ? a : b)) : null;
  if (cheapest) {
    let saving = 0;
    let count = 0;
    for (const r of rows) {
      const s = stats.find((m) => m.model === r.model);
      if (!s || s.perMTok < cheapest.perMTok * 2 || r.requests > 15 || r.cost < 0.25) continue;
      saving += Math.max(0, r.cost - (r.tokens * cheapest.perMTok) / 1e6);
      count += 1;
    }
    if (saving >= MIN_SAVING) {
      out.push({ id: "light-on-heavy", title: `${count} short ${count === 1 ? "session" : "sessions"} ran on a pricier model`, detail: `Sessions under 15 requests on a model that costs over twice as much per token as ${cheapest.model}. Rough saving if they had used it.`, saving });
    }
  }
  const per = (list: Row[]) => {
    const requests = list.reduce((s, r) => s + r.requests, 0);
    return requests ? list.reduce((s, r) => s + r.cost, 0) / requests : 0;
  };
  const priced = rows.filter((r) => r.cost > 0);
  const long = priced.filter((r) => r.requests >= 150);
  const short = priced.filter((r) => r.requests >= 10 && r.requests <= 80);
  if (long.length > 0 && short.length >= 3 && per(short) > 0) {
    const ratio = per(long) / per(short);
    const excess = long.reduce((s, r) => s + Math.max(0, r.cost - r.requests * per(short)), 0);
    if (ratio >= 1.5 && excess >= MIN_SAVING) {
      out.push({ id: "long-sessions", title: `Long sessions cost ${ratio.toFixed(1)}× more per request`, detail: `${long.length} ${long.length === 1 ? "session" : "sessions"} passed 150 requests. The conversation grows each turn, so starting fresh after a milestone is cheaper.`, saving: excess });
    }
  }
  return out.sort((a, b) => b.saving - a.saving);
}

const parse = (d: string) => new Date(`${d}T12:00:00Z`);

export function projection(days: Day[], today: string) {
  const [y, m] = today.split("-").map(Number);
  const prefix = `${y}-${String(m).padStart(2, "0")}-`;
  const spent = days.filter((d) => d.date.startsWith(prefix)).reduce((s, d) => s + d.cost, 0);
  const dayOfMonth = Number(today.slice(8, 10));
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { spent, projected: dayOfMonth > 0 ? (spent / dayOfMonth) * length : 0, dayOfMonth, length };
}

export function weekOverWeek(days: Day[]) {
  const sum = (list: Day[]) => list.reduce((s, d) => s + d.cost, 0);
  const last = days.slice(-7);
  const before = days.slice(-14, -7);
  const this7 = sum(last);
  const prev7 = sum(before);
  return { this7, prev7, change: prev7 > 0 ? ((this7 - prev7) / prev7) * 100 : null };
}

export function busiestDay(days: Day[]): Day | null {
  return days.reduce<Day | null>((best, d) => (d.cost > (best?.cost ?? 0) ? d : best), null);
}

export function weekdayAverages(days: Day[]): number[] {
  const sums = Array(7).fill(0);
  const counts = Array(7).fill(0);
  for (const d of days) {
    const w = (parse(d.date).getUTCDay() + 6) % 7;
    sums[w] += d.cost;
    counts[w] += 1;
  }
  return sums.map((s, i) => (counts[i] ? s / counts[i] : 0));
}
