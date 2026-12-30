import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  fetchAtcoderCatalog,
  fetchAtcoderSubmissions,
} from '../../common/utils/atcoder-api';
import { fetchCodeforcesSubmissions } from '../../common/utils/codeforces-api';
import { CatalogService } from '../problems/catalog.service';
import {
  addUtcDays,
  toUtcDayKey,
  utcDayKeyToStartMs,
} from '../trainings/utils/date-key';
import { JUDGES } from '../upsolve/schemas/judge';
import { toPlannerSubmissions } from '../upsolve/utils/atcoder-sync';
import {
  creditedDays,
  dailyStreak,
  pickDaily,
  pickKey,
  type DailySubmission,
} from './daily.logic';
import {
  DailyProblem,
  DailySolve,
  type DailyProblemDocument,
  type DailySolveDocument,
} from './daily.schema';

/**
 * How many of a member's newest Codeforces submissions a check reads.
 * ponytail: an accept followed by more than this many submissions before the
 * check is missed; read further back if that ever happens to someone.
 */
const CHECKED_SUBMISSIONS = 50;

const isDuplicate = (err: unknown) =>
  !!err && typeof err === 'object' && (err as { code?: number }).code === 11000;

@Injectable()
export class DailyService {
  private readonly logger = new Logger(DailyService.name);

  constructor(
    @InjectModel(DailyProblem.name)
    private readonly problems: Model<DailyProblemDocument>,
    @InjectModel(DailySolve.name)
    private readonly solves: Model<DailySolveDocument>,
    private readonly catalog: CatalogService,
  ) {}

  /**
   * A day's problems, Codeforces first. With `draw`, a judge that has none yet
   * gets one drawn and stored; if two requests draw at once the first stored
   * one stays and both answer it. Without the catalogue (the judges cannot be
   * reached) whatever is stored is served and the next request draws again.
   */
  private async problemsOf(day: string, draw: boolean) {
    let stored = await this.problems.find({ day }).lean();
    if (draw && stored.length < JUDGES.length) {
      const all = await this.catalog.all().catch((err: unknown) => {
        this.logger.warn(`No daily problem drawn for ${day}: ${String(err)}`);
        return null;
      });
      if (all) {
        const earlier = await this.problems
          .find()
          .select('judge contestId index')
          .lean();
        const used = new Set(earlier.map(pickKey));
        for (const judge of JUDGES) {
          if (stored.some((p) => p.judge === judge)) continue;
          const p = pickDaily(all, judge, used);
          if (!p) continue;
          await this.problems
            .create({
              day,
              judge,
              contestId: p.contestId,
              index: p.index,
              name: p.name,
              rating: p.rating!, // pickDaily only answers rated problems
              tags: p.tags,
              url: p.url,
            })
            .catch((err: unknown) => {
              if (!isDuplicate(err)) throw err;
            });
        }
        stored = await this.problems.find({ day }).lean();
      }
    }
    return JUDGES.flatMap((judge) => stored.filter((p) => p.judge === judge));
  }

  /**
   * What the streak menu and the daily page show: one day's problems (today's
   * unless an earlier `day` is asked for), every day the member kept, and the
   * streak those days make.
   */
  async overview(userId: string, day?: string, nowMs: number = Date.now()) {
    const today = toUtcDayKey(nowMs);
    const shown = day && day < today ? day : today;
    const [problems, solves] = await Promise.all([
      this.problemsOf(shown, shown === today),
      this.solves
        .find({ user: new Types.ObjectId(userId) })
        .select('day judge')
        .lean(),
    ]);
    const solvedDays = solves.map((s) => s.day).sort();
    // asked after today's are drawn, so the very first day already counts
    const first = await this.problems
      .findOne()
      .sort({ day: 1 })
      .select('day')
      .lean();
    return {
      today,
      day: shown,
      /** The earliest day that has problems: the calendar goes back to it. */
      firstDay: first?.day ?? null,
      problems: problems.map((p) => ({
        judge: p.judge,
        contestId: p.contestId,
        index: p.index,
        name: p.name,
        rating: p.rating,
        tags: p.tags,
        url: p.url,
      })),
      /** Which of the shown day's problems kept it, if one did. */
      solvedJudge: solves.find((s) => s.day === shown)?.judge ?? null,
      solvedDays,
      ...dailyStreak(solvedDays, today),
      /** When the next day starts, in milliseconds. */
      resetsAt: utcDayKeyToStartMs(addUtcDays(today, 1)),
    };
  }

  /**
   * Reads the member's newest submissions on each judge they have a handle
   * for and keeps the days they earn. Codeforces is read from Codeforces and
   * is current to the second. AtCoder has no public list of submissions (its
   * own pages need a sign-in), so its accepts are read from AtCoder Problems,
   * which collects them minutes to hours after they happen: a check right after
   * an AtCoder accept does not see it yet, and a later one does. Yesterday is read as well as today, so
   * an accept just before midnight still counts when it is checked after.
   */
  async check(
    user: { id: string; codeforces?: string; atcoder?: string },
    nowMs: number = Date.now(),
  ) {
    if (!user.codeforces && !user.atcoder)
      throw new BadRequestException(
        'Connect a Codeforces or AtCoder handle to keep a streak.',
      );
    const today = toUtcDayKey(nowMs);
    const yesterday = addUtcDays(today, -1);
    const picks = await this.problems
      .find({ day: { $in: [yesterday, today] } })
      .lean();

    // A judge that cannot be reached is skipped; the other still counts.
    const quiet = (read: Promise<DailySubmission[]>) => read.catch(() => null);
    const [codeforces, atcoder] = await Promise.all([
      user.codeforces
        ? quiet(
            fetchCodeforcesSubmissions(
              user.codeforces,
              CHECKED_SUBMISSIONS,
            ) as Promise<DailySubmission[]>,
          )
        : [],
      user.atcoder
        ? quiet(
            Promise.all([
              fetchAtcoderSubmissions(
                user.atcoder,
                utcDayKeyToStartMs(yesterday) / 1000,
              ),
              fetchAtcoderCatalog(),
            ]).then(([subs, catalog]) => toPlannerSubmissions(subs, catalog)),
          )
        : [],
    ]);
    if ((!user.codeforces || !codeforces) && (!user.atcoder || !atcoder))
      throw new ServiceUnavailableException(
        'The judges could not be reached. Try again in a minute.',
      );

    const credits = creditedDays(picks, {
      codeforces: codeforces ?? [],
      atcoder: atcoder ?? [],
    });
    const userId = new Types.ObjectId(user.id);
    for (const { day, judge, solvedAt } of credits)
      await this.solves
        .updateOne(
          { user: userId, day },
          { $setOnInsert: { judge, solvedAt } },
          { upsert: true },
        )
        .catch((err: unknown) => {
          if (!isDuplicate(err)) throw err;
        });
    return {
      ...(await this.overview(user.id, undefined, nowMs)),
      /** Judges the member has a handle for that could not be read this time. */
      unreached: JUDGES.filter(
        (judge) => user[judge] && !{ codeforces, atcoder }[judge],
      ),
    };
  }
}
