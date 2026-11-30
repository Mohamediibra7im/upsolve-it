import { Test } from '@nestjs/testing';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule, getConnectionToken } from '@nestjs/mongoose';
import { Connection, Types } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { AuthGuard } from '../src/common/guards/auth.guard';
import {
  fetchAtcoderCatalog,
  fetchAtcoderSubmissions,
} from '../src/common/utils/atcoder-api';
import { fetchCodeforcesSubmissions } from '../src/common/utils/codeforces-api';
import { DailyController } from '../src/modules/daily/daily.controller';
import { DailyModule } from '../src/modules/daily/daily.module';
import { DailyService } from '../src/modules/daily/daily.service';
import {
  CatalogService,
  type CatalogProblem,
} from '../src/modules/problems/catalog.service';

// No judge is asked in a test: the catalogue and the submissions are made up.
jest.mock('../src/common/utils/codeforces-api');
jest.mock('../src/common/utils/atcoder-api');
jest.setTimeout(120_000);

const at = (iso: string) => Date.parse(iso);
const catalogOf = (from: number): CatalogProblem[] =>
  Array.from({ length: 40 }, (_, i) => [
    {
      judge: 'codeforces' as const,
      contestId: from + i,
      index: 'A',
      name: `Codeforces ${from + i}`,
      rating: 800 + (i % 28) * 100,
      tags: ['dp'],
      url: `https://codeforces.com/problemset/problem/${from + i}/A`,
    },
    {
      judge: 'atcoder' as const,
      contestId: `abc${from + i}`,
      index: 'A',
      name: `AtCoder ${from + i}`,
      rating: 800 + (i % 28) * 100,
      tags: [],
      url: `https://atcoder.jp/contests/abc${from + i}/tasks/abc${from + i}_a`,
    },
  ]).flat();

describe('the daily problems against a real database', () => {
  let mongo: MongoMemoryReplSet;
  let db: Connection;
  let daily: DailyService;
  const all = jest.fn<Promise<CatalogProblem[]>, []>();
  const newUser = () => new Types.ObjectId().toString();
  const ids = (problems: { judge: string; contestId: unknown }[]) =>
    problems.map((p) => `${p.judge}:${String(p.contestId)}`);

  beforeAll(async () => {
    mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          ignoreEnvVars: true,
          isGlobal: true,
          load: [
            () => ({
              NODE_ENV: 'test',
              JWT_SECRET: 'test-access-secret-at-least-32-characters',
              JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters',
            }),
          ],
        }),
        MongooseModule.forRoot(mongo.getUri('daily_test')),
        DailyModule,
      ],
    })
      .overrideProvider(CatalogService)
      .useValue({ all })
      .compile();
    db = module.get(getConnectionToken());
    daily = module.get(DailyService);
    await db.model('DailyProblem').init();
    await db.model('DailySolve').init();
  });
  beforeEach(async () => {
    await db.model('DailyProblem').deleteMany({});
    await db.model('DailySolve').deleteMany({});
    all.mockReset().mockResolvedValue(catalogOf(100));
    jest.mocked(fetchCodeforcesSubmissions).mockReset().mockResolvedValue([]);
    jest.mocked(fetchAtcoderSubmissions).mockReset().mockResolvedValue([]);
    jest.mocked(fetchAtcoderCatalog).mockReset().mockResolvedValue({
      contests: new Map(),
      problems: new Map(),
    });
  });
  afterAll(async () => {
    await db?.close();
    await mongo?.stop();
  });

  it('gives a day one problem per judge, with no look at the member', async () => {
    const now = at('2026-11-30T10:00:00Z');
    const mine = await daily.overview(newUser(), undefined, now);
    expect(mine.problems.map((p) => p.judge)).toEqual([
      'codeforces',
      'atcoder',
    ]);
    for (const p of mine.problems) {
      expect(p.rating).toBeGreaterThanOrEqual(800);
      expect(p.rating).toBeLessThanOrEqual(3500);
    }
    const theirs = await daily.overview(newUser(), undefined, now);
    expect(ids(theirs.problems)).toEqual(ids(mine.problems));
  });

  it('keeps the day’s problems when the catalogue changes or is gone', async () => {
    const now = at('2026-11-30T10:00:00Z');
    const first = await daily.overview(newUser(), undefined, now);

    all.mockResolvedValue(catalogOf(900));
    const second = await daily.overview(newUser(), undefined, now + 3_600_000);
    expect(ids(second.problems)).toEqual(ids(first.problems));

    all.mockRejectedValue(new Error('the judges are down'));
    const third = await daily.overview(newUser(), undefined, now + 7_200_000);
    expect(ids(third.problems)).toEqual(ids(first.problems));
    // stored problems are served without asking for the catalogue at all
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('stores one pair when the first requests of a day arrive together', async () => {
    const now = at('2026-11-30T00:00:01Z');
    const answers = await Promise.all(
      Array.from({ length: 8 }, () =>
        daily.overview(newUser(), undefined, now),
      ),
    );
    expect(await db.model('DailyProblem').countDocuments()).toBe(2);
    for (const a of answers)
      expect(ids(a.problems)).toEqual(ids(answers[0].problems));
  });

  it('gives each new day problems no earlier day had', async () => {
    const seen = new Set<string>();
    for (let d = 1; d <= 20; d++) {
      const day = `2026-11-${String(d).padStart(2, '0')}`;
      const { problems } = await daily.overview(
        newUser(),
        undefined,
        at(`${day}T12:00:00Z`),
      );
      expect(problems).toHaveLength(2);
      for (const id of ids(problems)) {
        expect(seen.has(id)).toBe(false);
        seen.add(id);
      }
    }
  });

  it('still answers when the judges cannot be reached, and draws later', async () => {
    const now = at('2026-11-30T10:00:00Z');
    all.mockRejectedValue(new Error('the judges are down'));
    const down = await daily.overview(newUser(), undefined, now);
    expect(down).toMatchObject({
      problems: [],
      current: 0,
      done: false,
      firstDay: null,
    });

    all.mockResolvedValue(catalogOf(100));
    expect(
      (await daily.overview(newUser(), undefined, now)).problems,
    ).toHaveLength(2);
  });

  it('shows an earlier day’s problems but never draws for one', async () => {
    const user = newUser();
    const monday = at('2026-11-30T10:00:00Z');
    const first = await daily.overview(user, undefined, monday);
    const tuesday = at('2026-12-01T10:00:00Z');

    const back = await daily.overview(user, '2026-11-30', tuesday);
    expect(back.day).toBe('2026-11-30');
    expect(back.today).toBe('2026-12-01');
    // the calendar goes back to the first day that had problems, no further
    expect(back.firstDay).toBe('2026-11-30');
    expect(ids(back.problems)).toEqual(ids(first.problems));

    // a day nobody opened has no problems, and asking does not make any
    const empty = await daily.overview(user, '2026-11-20', tuesday);
    expect(empty.problems).toEqual([]);
    // a day that has not come is answered with today
    expect((await daily.overview(user, '2027-01-01', tuesday)).day).toBe(
      '2026-12-01',
    );
    expect(await db.model('DailyProblem').distinct('day')).toEqual([
      '2026-11-30',
      '2026-12-01',
    ]);
  });

  it('credits a fresh accept on either judge and counts the streak', async () => {
    const user = newUser();
    const handles = { id: user, codeforces: 'tourist', atcoder: 'chokudai' };
    const day1 = at('2026-11-29T10:00:00Z');
    const day2 = at('2026-11-30T10:00:00Z');
    const [cf1] = (await daily.overview(user, undefined, day1)).problems;
    const [, ac2] = (await daily.overview(user, undefined, day2)).problems;

    // day one: an old accept on the problem does not count
    jest.mocked(fetchCodeforcesSubmissions).mockResolvedValue([
      {
        creationTimeSeconds: at('2025-01-01T10:00:00Z') / 1000,
        verdict: 'OK',
        problem: { contestId: cf1.contestId, index: cf1.index },
      },
    ]);
    expect(await daily.check(handles, day1)).toMatchObject({
      done: false,
      current: 0,
    });

    // then it is accepted again, late on day one, and checked on day two
    jest.mocked(fetchCodeforcesSubmissions).mockResolvedValue([
      {
        creationTimeSeconds: at('2026-11-29T23:50:00Z') / 1000,
        verdict: 'OK',
        problem: { contestId: cf1.contestId, index: cf1.index },
      },
    ]);
    expect(await daily.check(handles, day2)).toMatchObject({
      done: false,
      current: 1,
      solvedDays: ['2026-11-29'],
    });
    // only the newest submissions are asked for
    expect(fetchCodeforcesSubmissions).toHaveBeenLastCalledWith('tourist', 50);

    // day two is kept with the AtCoder problem
    jest.mocked(fetchAtcoderSubmissions).mockResolvedValue([
      {
        id: 1,
        epoch_second: at('2026-11-30T11:00:00Z') / 1000,
        problem_id: `${String(ac2.contestId)}_a`,
        contest_id: String(ac2.contestId),
        result: 'AC',
      } as never,
    ]);
    const after = await daily.check(handles, at('2026-11-30T11:05:00Z'));
    expect(after).toMatchObject({
      done: true,
      current: 2,
      best: 2,
      solvedDays: ['2026-11-29', '2026-11-30'],
    });

    // checking again changes nothing, and nobody else is credited
    await daily.check(handles, at('2026-11-30T11:06:00Z'));
    expect(await db.model('DailySolve').countDocuments()).toBe(2);
    expect(
      (await daily.overview(newUser(), undefined, day2)).solvedDays,
    ).toEqual([]);
  });

  it('checks the judge that answers when the other cannot be reached', async () => {
    const user = newUser();
    const now = at('2026-11-30T10:00:00Z');
    const [cf] = (await daily.overview(user, undefined, now)).problems;
    jest.mocked(fetchCodeforcesSubmissions).mockResolvedValue([
      {
        creationTimeSeconds: now / 1000 - 60,
        verdict: 'OK',
        problem: { contestId: cf.contestId, index: cf.index },
      },
    ]);
    jest
      .mocked(fetchAtcoderSubmissions)
      .mockRejectedValue(new Error('AtCoder Problems is down'));
    const handles = { id: user, codeforces: 'tourist', atcoder: 'chokudai' };
    // the answer names the judge that was not read, so the page can say so
    expect(await daily.check(handles, now)).toMatchObject({
      done: true,
      unreached: ['atcoder'],
    });
    jest.mocked(fetchAtcoderSubmissions).mockResolvedValue([]);
    expect((await daily.check(handles, now)).unreached).toEqual([]);
    jest
      .mocked(fetchAtcoderSubmissions)
      .mockRejectedValue(new Error('AtCoder Problems is down'));

    jest
      .mocked(fetchCodeforcesSubmissions)
      .mockRejectedValue(new Error('Codeforces is down'));
    await expect(daily.check(handles, now)).rejects.toThrow(
      'could not be reached',
    );
  });

  it('refuses a check from a member with no judge connected', async () => {
    await expect(daily.check({ id: newUser() })).rejects.toThrow(
      'Connect a Codeforces or AtCoder handle',
    );
  });

  it('is for signed-in members only', () => {
    const guards = Reflect.getMetadata('__guards__', DailyController) as
      unknown[] | undefined;
    expect(guards).toContain(AuthGuard);
  });
});
