import type { CatalogProblem } from '../problems/catalog.service';
import {
  DAILY_RATINGS,
  creditedDays,
  dailyStreak,
  pickDaily,
  pickKey,
} from './daily.logic';

const problem = (
  judge: CatalogProblem['judge'],
  contestId: number | string,
  rating: number | null,
  tags: string[] = [],
): CatalogProblem => ({
  judge,
  contestId,
  index: 'A',
  name: `${contestId}A`,
  rating,
  tags,
  url: '',
});

/** A `rand` that answers the given numbers in turn. */
const rolls = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length];
};
/** The roll that draws `rating` out of the 28 steps from 800 to 3500. */
const rollFor = (rating: number) =>
  (DAILY_RATINGS.indexOf(rating) + 0.5) / DAILY_RATINGS.length;

describe('pickDaily', () => {
  const catalog = [
    ...DAILY_RATINGS.map((rating, i) =>
      problem('codeforces', 1000 + i, rating),
    ),
    problem('codeforces', 1, null), // not rated yet
    problem('codeforces', 2, 1500, ['*special']),
    problem('atcoder', 'abc300', 1500),
    problem('atcoder', 'arc100', 2600),
  ];

  it('draws every rating from 800 to 3500 with the same chance', () => {
    expect(DAILY_RATINGS).toHaveLength(28);
    expect(DAILY_RATINGS[0]).toBe(800);
    expect(DAILY_RATINGS[27]).toBe(3500);
    for (const rating of DAILY_RATINGS)
      expect(
        pickDaily(catalog, 'codeforces', new Set(), rolls(rollFor(rating), 0))
          ?.rating,
      ).toBe(rating);
  });

  it('keeps to the judge asked for', () => {
    for (const rating of DAILY_RATINGS) {
      const picked = pickDaily(
        catalog,
        'atcoder',
        new Set(),
        rolls(rollFor(rating), 0),
      );
      expect(picked?.judge).toBe('atcoder');
    }
  });

  it('never picks an unrated or a special problem', () => {
    const only = [catalog[28], catalog[29]];
    expect(pickDaily(only, 'codeforces', new Set(), rolls(0.3, 0))).toBeNull();
  });

  it('never repeats a problem of an earlier day', () => {
    const used = new Set(
      catalog.filter((p) => p.contestId !== 1010).map(pickKey),
    );
    for (const rating of DAILY_RATINGS)
      expect(
        pickDaily(catalog, 'codeforces', used, rolls(rollFor(rating), 0))
          ?.contestId,
      ).toBe(1010);
  });

  it('falls to the nearest rating that still has a problem', () => {
    // AtCoder here has 1500 and 2600 only
    const at = (rating: number) =>
      pickDaily(catalog, 'atcoder', new Set(), rolls(rollFor(rating), 0))
        ?.rating;
    expect(at(800)).toBe(1500);
    expect(at(2000)).toBe(1500);
    expect(at(2100)).toBe(2600);
    expect(at(3500)).toBe(2600);
  });

  it('picks among the problems of the drawn rating at random', () => {
    const three = [10, 11, 12].map((id) => problem('codeforces', id, 1200));
    const pick = (second: number) =>
      pickDaily(three, 'codeforces', new Set(), rolls(rollFor(1200), second))
        ?.contestId;
    expect(pick(0)).toBe(10);
    expect(pick(0.5)).toBe(11);
    expect(pick(0.99)).toBe(12);
  });

  it('answers null when nothing is left to pick', () => {
    expect(pickDaily([], 'codeforces', new Set())).toBeNull();
  });
});

const at = (iso: string) => Date.parse(iso) / 1000;
const sub = (
  contestId: number | string,
  iso: string,
  verdict = 'OK',
  index = 'A',
) => ({
  creationTimeSeconds: at(iso),
  verdict,
  problem: { contestId, index },
});

describe('creditedDays', () => {
  const picks = [
    {
      day: '2026-11-29',
      judge: 'codeforces' as const,
      contestId: 50,
      index: 'A',
    },
    {
      day: '2026-11-30',
      judge: 'codeforces' as const,
      contestId: 60,
      index: 'A',
    },
    {
      day: '2026-11-30',
      judge: 'atcoder' as const,
      contestId: 'abc300',
      index: 'A',
    },
  ];
  const days = (codeforces: object[] = [], atcoder: object[] = []) =>
    creditedDays(picks, { codeforces, atcoder } as never).map((c) => c.day);

  it('credits an accept on the day’s problem made during that day', () => {
    expect(days([sub(60, '2026-11-30T10:00:00Z')])).toEqual(['2026-11-30']);
  });

  it('credits an AtCoder accept the same way', () => {
    const credit = creditedDays(picks, {
      codeforces: [],
      atcoder: [sub('abc300', '2026-11-30T23:59:59Z')],
    });
    expect(credit).toEqual([
      {
        day: '2026-11-30',
        judge: 'atcoder',
        solvedAt: Date.parse('2026-11-30T23:59:59Z'),
      },
    ]);
  });

  it('does not credit an accept from before the day, or after it', () => {
    expect(days([sub(60, '2024-01-01T10:00:00Z')])).toEqual([]);
    expect(days([sub(60, '2026-11-29T23:59:59Z')])).toEqual([]);
    expect(days([sub(60, '2026-12-01T00:00:00Z')])).toEqual([]);
  });

  it('does not credit another problem, another letter or a wrong answer', () => {
    expect(days([sub(61, '2026-11-30T10:00:00Z')])).toEqual([]);
    expect(days([sub(60, '2026-11-30T10:00:00Z', 'OK', 'B')])).toEqual([]);
    expect(days([sub(60, '2026-11-30T10:00:00Z', 'WRONG_ANSWER')])).toEqual([]);
  });

  it('does not credit one judge’s problem with the other judge’s accept', () => {
    expect(days([], [sub(60, '2026-11-30T10:00:00Z')])).toEqual([]);
  });

  it('credits yesterday for a late accept that is checked after midnight', () => {
    expect(days([sub(50, '2026-11-29T23:50:00Z')])).toEqual(['2026-11-29']);
  });

  it('credits a day once, with its first accept', () => {
    const credit = creditedDays(picks, {
      codeforces: [
        sub(60, '2026-11-30T12:00:00Z'),
        sub(60, '2026-11-30T09:00:00Z'),
      ],
      atcoder: [sub('abc300', '2026-11-30T11:00:00Z')],
    });
    expect(credit).toEqual([
      {
        day: '2026-11-30',
        judge: 'codeforces',
        solvedAt: Date.parse('2026-11-30T09:00:00Z'),
      },
    ]);
  });

  it('reads a Codeforces contest id whether it is a number or text', () => {
    expect(days([sub('60', '2026-11-30T10:00:00Z')])).toEqual(['2026-11-30']);
  });
});

describe('dailyStreak', () => {
  const today = '2026-11-30';

  it('is empty with no solved day', () => {
    expect(dailyStreak([], today)).toEqual({
      done: false,
      current: 0,
      best: 0,
    });
  });

  it('counts the days in a row, today included once it is done', () => {
    expect(dailyStreak(['2026-11-28', '2026-11-29'], today)).toEqual({
      done: false,
      current: 2,
      best: 2,
    });
    expect(
      dailyStreak(['2026-11-28', '2026-11-29', '2026-11-30'], today),
    ).toEqual({ done: true, current: 3, best: 3 });
  });

  it('starts over after a missed day and keeps the best run', () => {
    const days = ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-29'];
    expect(dailyStreak(days, today)).toEqual({
      done: false,
      current: 1,
      best: 3,
    });
    // a whole day without a solve ends the run
    expect(dailyStreak(days, '2026-12-01')).toEqual({
      done: false,
      current: 0,
      best: 3,
    });
  });

  it('runs across the end of a month', () => {
    expect(
      dailyStreak(['2026-10-31', '2026-11-01'], '2026-11-01').current,
    ).toBe(2);
  });
});
