import { AtcoderService, codeforcesRating } from './atcoder.service';
import {
  clipDifficulty,
  homeContest,
  unclipDifficulty,
} from '../../common/utils/atcoder-api';

const answer = (body: unknown) =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve(body),
  } as Response);
const submission = (id: number, task: string, result: string, at: number) => ({
  id,
  epoch_second: at,
  problem_id: task,
  contest_id: 'abc300',
  result,
});

describe('codeforcesRating', () => {
  const at = (...difficulties: number[]) => difficulties.map(codeforcesRating);

  it('puts easy tasks a few hundred above their AtCoder number', () => {
    expect(at(400, 650, 800, 1200)).toEqual([1000, 1200, 1300, 1600]);
  });

  it('puts the middle closer to it, where the old line was 200 too high', () => {
    expect(at(1400, 1600, 2000, 2400)).toEqual([1700, 1800, 2100, 2400]);
  });

  it('meets it at the hard end', () => {
    expect(at(2800, 3200)).toEqual([2800, 3100]);
  });

  it('reads the squeezed low end as 800, the lowest Codeforces rating', () => {
    expect(at(0, 5, 100, 300)).toEqual([800, 800, 800, 800]);
    expect(at(350)).toEqual([900]);
  });

  it('never passes 3500, and a harder task never reads as an easier one', () => {
    expect(at(4383)).toEqual([3500]);
    const all = at(...Array.from({ length: 460 }, (_, i) => i * 10));
    expect(all).toEqual([...all].sort((a, b) => a - b));
  });

  it('undoes the squeeze AtCoder Problems applies under 400', () => {
    for (const real of [-300, 0, 250, 400, 1900])
      expect(
        Math.abs(unclipDifficulty(clipDifficulty(real)) - real),
      ).toBeLessThan(5);
  });
});

describe('homeContest', () => {
  const rerun = { contestId: 'adt_all_20261027_2', index: 'H' };
  it('is the contest the task id starts with, wherever the task list points', () => {
    expect(
      homeContest('abc300_e', [rerun, { contestId: 'abc300', index: 'E' }]),
    ).toEqual({ contestId: 'abc300', index: 'E' });
  });

  it('is otherwise a contest that is not a daily training re-run', () => {
    expect(
      homeContest('1202Contest_a', [
        rerun,
        { contestId: 'DEGwer2023', index: 'A' },
      ]),
    ).toEqual({ contestId: 'DEGwer2023', index: 'A' });
    expect(homeContest('x_a', [rerun])).toEqual(rerun);
  });
});

describe('AtcoderService', () => {
  let service: AtcoderService;
  let submissions: ReturnType<typeof submission>[] | Error;
  let asked: string[];
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    service = new AtcoderService();
    submissions = [];
    asked = [];
    fetchMock = jest.spyOn(global, 'fetch').mockImplementation((input) => {
      const url = input as string;
      if (url.endsWith('contests.json'))
        return answer([
          { id: 'abc300', start_epoch_second: 1000, duration_second: 6000 },
        ]);
      if (url.endsWith('problems.json'))
        return answer(
          ['a', 'b', 'c'].map((l) => ({
            id: `abc300_${l}`,
            contest_id: 'abc300',
            problem_index: l.toUpperCase(),
            name: `Task ${l.toUpperCase()}`,
          })),
        );
      if (url.endsWith('contest-problem.json')) return answer([]);
      if (url.endsWith('problem-models.json'))
        return answer({
          abc300_a: { difficulty: -1147, is_experimental: false },
          abc300_b: { difficulty: 900, is_experimental: false },
          abc300_c: { difficulty: 1500, is_experimental: true },
        });
      if (url.includes('/user/submissions')) {
        asked.push(url.slice(url.indexOf('?')));
        return submissions instanceof Error
          ? Promise.reject(submissions)
          : answer(submissions);
      }
      return Promise.reject(new Error(`unexpected request to ${url}`));
    });
  });
  afterEach(() => fetchMock.mockRestore());

  it('lists tasks with a settled difficulty, rated for a training set', async () => {
    expect(await service.trainingProblems()).toEqual([
      {
        contestId: 'abc300',
        index: 'A',
        name: 'Task A',
        // -1147 is squeezed to a small positive number first, as AtCoder Problems shows it
        difficulty: 8,
        rating: 800,
        url: 'https://atcoder.jp/contests/abc300/tasks/abc300_a',
      },
      {
        contestId: 'abc300',
        index: 'B',
        name: 'Task B',
        difficulty: 900,
        rating: 1400,
        url: 'https://atcoder.jp/contests/abc300/tasks/abc300_b',
      },
    ]);
  });

  it('reads the history once, then only what is new, and not too often', async () => {
    submissions = [
      submission(1, 'abc300_a', 'WA', 100),
      submission(2, 'abc300_a', 'AC', 200),
    ];
    const t0 = 1_000_000;
    expect(await service.submissionsOf('Someone', t0)).toEqual([
      {
        creationTimeSeconds: 100,
        verdict: 'WRONG_ANSWER',
        problem: { contestId: 'abc300', index: 'A' },
      },
      {
        creationTimeSeconds: 200,
        verdict: 'OK',
        problem: { contestId: 'abc300', index: 'A' },
      },
    ]);
    expect(asked).toEqual(['?user=someone&from_second=0']);

    // inside the gap: answered from memory
    submissions = [submission(3, 'abc300_b', 'WJ', 300)];
    expect(await service.submissionsOf('someone', t0 + 5_000)).toHaveLength(2);
    expect(asked).toHaveLength(1);

    // after it: asked again from a day before the last one, repeating none
    submissions = [
      submission(2, 'abc300_a', 'AC', 200),
      submission(3, 'abc300_b', 'WJ', 300),
    ];
    const later = await service.submissionsOf('someone', t0 + 20_000);
    expect(asked[1]).toBe('?user=someone&from_second=0');
    expect(later.map((s) => s.verdict)).toEqual([
      'WRONG_ANSWER',
      'OK',
      'TESTING',
    ]);
  });

  it('takes the result of a submission it first saw waiting for the judge', async () => {
    submissions = [submission(1, 'abc300_a', 'WJ', 100)];
    await service.submissionsOf('someone', 0);
    submissions = [submission(1, 'abc300_a', 'AC', 100)];
    const later = await service.submissionsOf('someone', 3_600_000);
    expect(later.map((s) => s.verdict)).toEqual(['OK']);
  });

  it('finds an accept AtCoder Problems collected after a newer submission', async () => {
    const newest = 1_000_000;
    submissions = [submission(2, 'abc300_b', 'WA', newest)];
    await service.submissionsOf('someone', 0);
    submissions = [
      submission(1, 'abc300_a', 'AC', newest - 3600),
      submission(2, 'abc300_b', 'WA', newest),
    ];
    const later = await service.submissionsOf('someone', 3_600_000);
    // a day back is enough: the whole history is not read again
    expect(asked[1]).toBe(`?user=someone&from_second=${newest - 86_400}`);
    expect(later.map((s) => `${s.problem.index} ${s.verdict}`)).toEqual([
      'A OK',
      'B WRONG_ANSWER',
    ]);
  });

  it('answers only what came since a moment, for a running session', async () => {
    submissions = [100, 200, 300].map((at) =>
      submission(at, 'abc300_a', 'WA', at),
    );
    const since = await service.submissionsOf('someone', 0, 200);
    expect(since.map((s) => s.creationTimeSeconds)).toEqual([200, 300]);
    // the whole history is still there for whoever asks for it
    expect(await service.submissionsOf('someone', 0)).toHaveLength(3);
  });

  it('keeps what it knows when AtCoder Problems stops answering', async () => {
    submissions = [submission(1, 'abc300_a', 'AC', 100)];
    await service.submissionsOf('someone', 0);
    submissions = new Error('connection reset');
    expect(await service.submissionsOf('someone', 60_000)).toHaveLength(1);
    // with nothing known there is nothing to fall back on
    await expect(service.submissionsOf('nobody', 60_000)).rejects.toThrow(
      'Unable to reach AtCoder Problems',
    );
  });
});
