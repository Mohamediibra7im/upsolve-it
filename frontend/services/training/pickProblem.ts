/** What the pick needs to know about a problem. */
type Pickable = { contestId: number; index: string };

const keyOf = (p: Pickable) => `${p.contestId}_${p.index}`;

/**
 * Takes one problem from the pool by chance, a newer one more often than an
 * older one, and notes it in `taken` so the set does not get it twice. Only a
 * pool with nothing else left gives a problem again.
 *
 * A Codeforces contest number grows with time, so it stands in for the date.
 * The problems are lined up by it, and the square root leans the draw towards
 * the new end: the newest quarter of a pool gets 44 picks in 100, the oldest
 * quarter 6. Going by the place in the line and not by the number itself, this
 * is as true of a pool with only old problems in it.
 */
export function pickProblem<T extends Pickable>(
  pool: T[],
  taken: Set<string>,
  random: () => number = Math.random,
): T | null {
  const left = pool.filter((p) => !taken.has(keyOf(p)));
  const line = (left.length > 0 ? left : [...pool]).sort(
    (a, b) => a.contestId - b.contestId,
  );
  const problem = line[Math.floor(Math.sqrt(random()) * line.length)];
  if (!problem) return null;
  taken.add(keyOf(problem));
  return problem;
}
