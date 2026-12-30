import { Injectable } from '@nestjs/common';
import {
  fetchAtcoderCatalog,
  fetchAtcoderSubmissions,
  unclipDifficulty,
  type AtcoderSubmission,
} from '../../common/utils/atcoder-api';

/** The newest submissions are asked for at most this often per handle. */
const MIN_GAP_MS = 15_000;
/**
 * How far before the last known submission a later read starts, in seconds.
 * AtCoder Problems collects some submissions out of order and stores some
 * before they are judged. On 30 December 2026 it had 14% of the last half
 * hour, half after two and a half hours, and 99% only after five and a half.
 * A day leaves room and is still one request.
 */
const SETTLES_WITHIN = 24 * 60 * 60;
/** A first read goes back through the whole history: up to 10,000 submissions. */
const HISTORY_PAGES = 20;
/**
 * Handles kept in memory; the one read longest ago makes room for a new one.
 * A full history of 10,000 submissions is about 1 MB.
 */
const MAX_HANDLES = 200;

/** Codeforces ratings at AtCoder 400, 800, 1200 and so on up to 3200. */
const CODEFORCES_AT = [950, 1300, 1620, 1840, 2115, 2425, 2810, 3140];

/**
 * An AtCoder difficulty as a rating on the Codeforces scale, where the levels
 * and slots of a training set live.
 *
 * Both judges give a problem the rating of a person with an even chance to
 * solve it, so people rated on both tell how the two scales line up. The
 * numbers above come from 276 people with the same handle on AtCoder's public
 * ranking and in the Codeforces API's list of rated users (December 2026),
 * with ten or more rated AtCoder contests and no sign of a different country.
 * The person at a given place in one order is matched with the person at that
 * place in the other, which reads the same in both directions. Between two
 * numbers the line is straight.
 *
 *   AtCoder        100   400   800  1200  1600  2000  2400  2800
 *   line before    800  1000  1300  1600  2000  2300  2600  2900
 *   now            800  1000  1300  1600  1800  2100  2400  2800
 *
 * The low end: AtCoder squeezes everything under 400 towards zero, so that is
 * undone first. Few of the 276 are under 400, so the first stretch just goes
 * on downwards, and what falls under 800 reads as 800, the lowest rating
 * Codeforces gives. In practice that is every task shown at 300 or less.
 *
 * ponytail: measured on people, not on problems, and by hand. Measure again
 * and change the numbers above to tune every set.
 */
export function codeforcesRating(atcoderDifficulty: number) {
  const step = unclipDifficulty(atcoderDifficulty) / 400 - 1;
  const from = Math.min(
    CODEFORCES_AT.length - 2,
    Math.max(0, Math.floor(step)),
  );
  const [low, high] = CODEFORCES_AT.slice(from, from + 2);
  const estimate = low + (high - low) * (step - from);
  return Math.min(3500, Math.max(800, Math.round(estimate / 100) * 100));
}

/** One submission in the shape of Codeforces `user.status`, which the app already reads. */
export type JudgeSubmission = {
  creationTimeSeconds: number;
  verdict: string;
  problem: { contestId: string; index: string };
};

/** Verdicts that are not a result yet: waiting for, or being, judged. */
const UNJUDGED = /^(WJ|WR|\d+\/\d+)/;

@Injectable()
export class AtcoderService {
  private readonly history = new Map<
    string,
    { submissions: AtcoderSubmission[]; fetchedAt: number }
  >();

  /** Every AtCoder task with a settled difficulty, rated on the Codeforces scale. */
  async trainingProblems() {
    const { problems } = await fetchAtcoderCatalog();
    return [...problems]
      .filter(([, p]) => p.difficulty !== undefined)
      .map(([taskId, p]) => ({
        contestId: p.contestId,
        index: p.index,
        name: p.name,
        rating: codeforcesRating(p.difficulty!),
        difficulty: p.difficulty!,
        url: `https://atcoder.jp/contests/${p.contestId}/tasks/${taskId}`,
      }));
  }

  /**
   * Every submission of a handle, oldest first. The first call reads the whole
   * history; later ones only ask again from a day before the last one known,
   * and not more often than every 15 seconds. A submission read again takes
   * its newest result. If AtCoder Problems cannot be reached, what is already
   * known is returned rather than nothing. With `since` (in seconds) only what
   * was sent from then on is returned.
   */
  async submissionsOf(
    handle: string,
    nowMs: number = Date.now(),
    since = 0,
  ): Promise<JudgeSubmission[]> {
    const key = handle.trim().toLowerCase();
    const known = this.history.get(key);
    let submissions = known?.submissions ?? [];
    if (!known || nowMs - known.fetchedAt >= MIN_GAP_MS) {
      const last = submissions[submissions.length - 1];
      try {
        const fresh = await fetchAtcoderSubmissions(
          key,
          last ? Math.max(0, last.epoch_second - SETTLES_WITHIN) : 0,
          known ? undefined : HISTORY_PAGES,
        );
        const byId = new Map([...submissions, ...fresh].map((s) => [s.id, s]));
        submissions = [...byId.values()].sort(
          (a, b) => a.epoch_second - b.epoch_second || a.id - b.id,
        );
      } catch (err) {
        if (!known) throw err;
      }
      this.history.delete(key);
      this.history.set(key, { submissions, fetchedAt: nowMs });
      if (this.history.size > MAX_HANDLES)
        this.history.delete(this.history.keys().next().value!);
    }

    const { problems } = await fetchAtcoderCatalog();
    const wanted = submissions.filter((s) => s.epoch_second >= since);
    return wanted.map((s) => ({
      creationTimeSeconds: s.epoch_second,
      verdict:
        s.result === 'AC'
          ? 'OK'
          : UNJUDGED.test(s.result)
            ? 'TESTING'
            : 'WRONG_ANSWER',
      // by the task's home contest and letter, whichever contest it was sent in
      problem: {
        contestId: problems.get(s.problem_id)?.contestId ?? s.contest_id,
        index:
          problems.get(s.problem_id)?.index ??
          s.problem_id.slice(s.problem_id.lastIndexOf('_') + 1).toUpperCase(),
      },
    }));
  }
}
