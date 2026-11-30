import type { CatalogProblem } from '../problems/catalog.service';
import { addUtcDays, toUtcDayKey } from '../trainings/utils/date-key';
import type { ContestId, Judge } from '../upsolve/schemas/judge';

/** The ratings a daily problem can have: 800 to 3500 in steps of 100. */
export const DAILY_RATINGS = Array.from(
  { length: 28 },
  (_, i) => 800 + i * 100,
);

export const pickKey = (p: {
  judge: Judge;
  contestId: ContestId;
  index: string;
}) => `${p.judge}:${p.contestId}:${p.index}`;

/**
 * One judge's problem of the day. The rating is drawn first, every rating with
 * the same chance, then a problem of that rating: so a hard day is as likely
 * as an easy one, however many problems the judge has at each rating. Nobody's
 * own rating is read. A rating with nothing left gives the nearest that has.
 */
export function pickDaily(
  all: CatalogProblem[],
  judge: Judge,
  used: Set<string>,
  rand: () => number = Math.random,
): CatalogProblem | null {
  const pool = all.filter(
    (p) =>
      p.judge === judge &&
      !!p.rating &&
      p.rating >= 800 &&
      p.rating <= 3500 &&
      !p.tags.includes('*special') &&
      !used.has(pickKey(p)),
  );
  if (!pool.length) return null;
  const target = DAILY_RATINGS[Math.floor(rand() * DAILY_RATINGS.length)];
  const gap = (p: CatalogProblem) => Math.abs(p.rating! - target);
  const nearest = pool.reduce((least, p) => Math.min(least, gap(p)), Infinity);
  // two ratings equally near: the lower one, so the answer does not depend on order
  const rating = Math.min(
    ...pool.filter((p) => gap(p) === nearest).map((p) => p.rating!),
  );
  const drawn = pool.filter((p) => p.rating === rating);
  return drawn[Math.floor(rand() * drawn.length)];
}

/** What is read of a submission, from either judge (the `user.status` shape). */
export type DailySubmission = {
  creationTimeSeconds: number;
  verdict?: string;
  problem: { contestId?: ContestId; index: string };
};
export type DailyPick = {
  day: string;
  judge: Judge;
  contestId: ContestId;
  index: string;
};

/**
 * The days these submissions earn: a day counts when one of its problems was
 * accepted during that same UTC day. The day comes from the submission's own
 * time, never from when it is checked, so a late accept still counts for its
 * day. An accept from an earlier day does not: the problem is solved again.
 */
export function creditedDays(
  picks: DailyPick[],
  submissions: Record<Judge, DailySubmission[]>,
) {
  const first = new Map<
    string,
    { day: string; judge: Judge; solvedAt: number }
  >();
  for (const pick of picks)
    for (const s of submissions[pick.judge] ?? []) {
      const solvedAt = s.creationTimeSeconds * 1000;
      if (
        s.verdict !== 'OK' ||
        String(s.problem.contestId) !== String(pick.contestId) ||
        s.problem.index !== pick.index ||
        toUtcDayKey(solvedAt) !== pick.day
      )
        continue;
      const known = first.get(pick.day);
      if (!known || solvedAt < known.solvedAt)
        first.set(pick.day, { day: pick.day, judge: pick.judge, solvedAt });
    }
  return [...first.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/**
 * The streak a set of solved days makes. The run still counts while today is
 * open: it only breaks once a whole day has passed without a solve.
 */
export function dailyStreak(solvedDays: Iterable<string>, today: string) {
  const days = new Set(solvedDays);
  const done = days.has(today);
  let current = 0;
  for (
    let day = done ? today : addUtcDays(today, -1);
    days.has(day);
    day = addUtcDays(day, -1)
  )
    current++;
  let best = 0;
  for (const day of days) {
    if (days.has(addUtcDays(day, -1))) continue; // not the first day of its run
    let run = 0;
    for (let d = day; days.has(d); d = addUtcDays(d, 1)) run++;
    best = Math.max(best, run);
  }
  return { done, current, best };
}
