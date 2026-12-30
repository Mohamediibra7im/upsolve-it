const DAY_MS = 86_400_000;
const keyOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * What a day of the calendar says. "missed" is only said of days after the
 * member's first solved day: before that there was no streak to miss.
 */
export type DayState = "solved" | "today" | "missed" | "before" | "future";
export type DayCell = { day: string; date: number; state: DayState };

/**
 * A month ("YYYY-MM") as cells in weeks that start on Sunday; `null` fills
 * the days of the first week that belong to the month before. Days are UTC
 * days, the same days the streak counts.
 */
export function monthGrid(
  month: string,
  solvedDays: Iterable<string>,
  today: string,
): (DayCell | null)[] {
  const solved = new Set(solvedDays);
  const first = [...solved].sort()[0];
  const start = Date.parse(`${month}-01T00:00:00Z`);
  const cells: (DayCell | null)[] = Array(new Date(start).getUTCDay()).fill(
    null,
  );
  for (let ms = start; keyOf(ms).startsWith(month); ms += DAY_MS) {
    const day = keyOf(ms);
    cells.push({
      day,
      date: new Date(ms).getUTCDate(),
      state: solved.has(day)
        ? "solved"
        : day === today
          ? "today"
          : day > today
            ? "future"
            : first && day > first
              ? "missed"
              : "before",
    });
  }
  return cells;
}

/** The month `delta` months from a "YYYY-MM" month. */
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

/**
 * How long to wait before asking for the day again: until just after it ends,
 * or a minute when it is already over (the answer was late, or this clock
 * runs ahead), so the question is never repeated without a pause.
 */
export function untilRefresh(resetsAt: number, now: number) {
  return resetsAt > now ? resetsAt - now + 1000 : 60_000;
}

/** "05:12:00": a number of milliseconds as a running clock. */
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

/** "5h 12m": how long a number of milliseconds is, for the time left today. */
export function timeLeft(ms: number) {
  if (ms < 60_000) return "under a minute";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** The streak's flame: its colours change at these many days in a row. */
export const TIERS = [
  { name: "Ember", from: 1 },
  { name: "Fire", from: 7 },
  { name: "Blaze", from: 30 },
  { name: "White heat", from: 100 },
  { name: "Blue flame", from: 365 },
];

/** Which flame a streak has, 1 to 5, and the one it is on the way to. */
export function flameTier(streak: number) {
  const reached = TIERS.filter((t) => streak >= t.from).length;
  return { tier: Math.max(1, reached), next: TIERS[reached] ?? null };
}
