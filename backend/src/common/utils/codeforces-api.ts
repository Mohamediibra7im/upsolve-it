import { BadRequestException } from '@nestjs/common';
import { keptCopy } from './kept-copy';

export async function fetchCodeforcesUserInfo(handles: string): Promise<any[]> {
  let data: any;
  try {
    const res = await fetch(
      `https://codeforces.com/api/user.info?handles=${encodeURIComponent(handles)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    data = await res.json();
  } catch {
    throw new BadRequestException(
      'Unable to reach Codeforces API. Please try again later.',
    );
  }

  if (data?.status !== 'OK' || !data.result) {
    const comment = data?.comment ?? '';
    if (comment.includes('not found') || comment.includes('handle')) {
      // the comment names the missing handle; batch callers drop it and retry
      throw new BadRequestException('Invalid Codeforces handle', {
        cause: comment,
      });
    }
    throw new BadRequestException(
      'Codeforces API is currently unavailable. Please try again later.',
    );
  }
  return data.result;
}

/**
 * A handle's submissions, newest first (Codeforces `user.status`): every one,
 * or only the newest `count`.
 */
export async function fetchCodeforcesSubmissions(
  handle: string,
  count?: number,
): Promise<any[]> {
  let data: any;
  try {
    const res = await fetch(
      `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}${count ? `&from=1&count=${count}` : ''}`,
      { signal: AbortSignal.timeout(15000) },
    );
    data = await res.json();
  } catch {
    throw new BadRequestException(
      'Unable to reach Codeforces API. Please try again later.',
    );
  }
  if (data?.status !== 'OK' || !Array.isArray(data.result)) {
    throw new BadRequestException(
      'Codeforces API is currently unavailable. Please try again later.',
    );
  }
  return data.result;
}

/** A problem as Codeforces `problemset.problems` lists it. */
export type CfProblem = {
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags?: string[];
};

const PROBLEMSET_TTL_MS = 12 * 60 * 60 * 1000;

/**
 * Every problemset problem, grouped by contest and in contest order.
 *
 * ponytail: one copy in memory, read again every 12 hours. A problem
 * shared by two divisions is listed under one of the two contests only, so the
 * other division's list stops short. Asking per contest would fix that, but
 * `contest.standings` no longer accepts a row limit and returns every row.
 */
export const fetchCodeforcesProblemset = keptCopy(
  PROBLEMSET_TTL_MS,
  async () => {
    try {
      const res = await fetch(
        'https://codeforces.com/api/problemset.problems?lang=en',
        { signal: AbortSignal.timeout(15000) },
      );
      const data: any = await res.json();
      if (data?.status !== 'OK' || !Array.isArray(data.result?.problems))
        throw new Error('unexpected answer');
      const byContest = new Map<number, CfProblem[]>();
      for (const p of data.result.problems as CfProblem[]) {
        if (typeof p.contestId !== 'number') continue;
        byContest.set(p.contestId, [...(byContest.get(p.contestId) ?? []), p]);
      }
      for (const list of byContest.values())
        list.sort((a, b) =>
          a.index.localeCompare(b.index, 'en', { numeric: true }),
        );
      return byContest;
    } catch {
      throw new BadRequestException(
        'Unable to reach Codeforces API. Please try again later.',
      );
    }
  },
);

/**
 * When each Codeforces contest started (contest id → epoch seconds), to put
 * problems of two judges in one newest-first order. Cached like the problem set.
 */
export const fetchCodeforcesContestStarts = keptCopy(
  PROBLEMSET_TTL_MS,
  async () => {
    try {
      const res = await fetch('https://codeforces.com/api/contest.list', {
        signal: AbortSignal.timeout(15000),
      });
      const data: any = await res.json();
      if (data?.status !== 'OK' || !Array.isArray(data.result))
        throw new Error('unexpected answer');
      const value = new Map<number, number>();
      for (const c of data.result as {
        id?: unknown;
        startTimeSeconds?: unknown;
      }[])
        if (typeof c.id === 'number' && typeof c.startTimeSeconds === 'number')
          value.set(c.id, c.startTimeSeconds);
      return value;
    } catch {
      throw new BadRequestException(
        'Unable to reach Codeforces API. Please try again later.',
      );
    }
  },
);
