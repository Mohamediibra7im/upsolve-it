import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { fetchAtcoderCatalog } from '../../../common/utils/atcoder-api';
import {
  fetchCodeforcesContestStarts,
  fetchCodeforcesProblemset,
} from '../../../common/utils/codeforces-api';
import { mailConfigured } from '../../../common/utils/mail';
import { listStatementFailures, usage } from '../../../common/utils/usage';
import {
  Announcement,
  type AnnouncementDocument,
} from '../../announcements/schemas/announcement.schema';
import {
  AuditLog,
  type AuditLogDocument,
} from '../../audit-logs/schemas/audit-log.schema';
import { User, type UserDocument } from '../../auth/schemas/user.schema';
import { DailySolve, type DailySolveDocument } from '../../daily/daily.schema';
import { FeedbackService } from '../../feedback/feedback.service';
import { HealthService } from '../../health/health.service';
import {
  Training,
  type TrainingDocument,
} from '../../trainings/schemas/training.schema';
import {
  addUtcDays,
  toUtcDayKey,
  utcDayKeyToStartMs,
} from '../../trainings/utils/date-key';
import type { Judge } from '../../upsolve/schemas/judge';
import { DAY_MS, HOUR_MS, SOLVED_COUNT } from './shared';
import { AdminTrainingService } from './training.service';

export const PERIODS = [1, 7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];
/** The bar chart never shows fewer days than this. */
const CHART_DAYS = 30;
/** This many wrong passwords in a day on one account is worth a look. */
const MANY_FAILED = 5;
const CACHE_MS = 30_000;

@Injectable()
export class AdminSystemService {
  private readonly cache = new Map<
    Period,
    { at: number; value: Awaited<ReturnType<AdminSystemService['numbers']>> }
  >();

  constructor(
    private readonly config: ConfigService,
    private readonly healthService: HealthService,
    private readonly feedback: FeedbackService,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel(Training.name)
    private readonly trainings: Model<TrainingDocument>,
    @InjectModel(DailySolve.name)
    private readonly dailySolves: Model<DailySolveDocument>,
    @InjectModel(AuditLog.name)
    private readonly audit: Model<AuditLogDocument>,
    @InjectModel(Announcement.name)
    private readonly announcements: Model<AnnouncementDocument>,
  ) {}

  /** The first page of the admin area in one answer. */
  async today(days: Period, nowMs = Date.now()) {
    const cached = this.cache.get(days);
    const value =
      cached && nowMs - cached.at < CACHE_MS
        ? cached.value
        : await this.numbers(days, nowMs);
    if (value !== cached?.value) this.cache.set(days, { at: nowMs, value });
    const [needs, health] = await Promise.all([
      this.needs(nowMs),
      this.health(),
    ]);
    return { days, ...value, needs, health };
  }

  /**
   * The four numbers of a period, each beside the same length of time before
   * it, and active people by day. Active means the same thing everywhere: a
   * log-in, a session started or a daily problem solved on that UTC day.
   */
  private async numbers(days: Period, nowMs: number) {
    const today = toUtcDayKey(nowMs);
    const start = addUtcDays(today, 1 - days);
    const before = addUtcDays(start, -days);
    const chartStart = addUtcDays(today, 1 - Math.max(days, CHART_DAYS));
    const from = before < chartStart ? before : chartStart;
    const fromMs = utcDayKeyToStartMs(from);
    const dayOf = (date: unknown) => ({
      $dateToString: { format: '%Y-%m-%d', date },
    });

    type Row = { _id: { day: string; user: Types.ObjectId } };
    const [trained, loggedIn, solvedDaily, joined, totalPeople] =
      await Promise.all([
        this.trainings.aggregate<Row & { sessions: number; solved: number }>([
          { $match: { startTime: { $gte: fromMs } } },
          {
            $group: {
              _id: { day: dayOf({ $toDate: '$startTime' }), user: '$user' },
              sessions: { $sum: 1 },
              solved: { $sum: SOLVED_COUNT },
            },
          },
        ]),
        this.audit.aggregate<Row>([
          {
            $match: {
              action: { $in: ['LOGIN', 'REGISTER'] },
              createdAt: { $gte: new Date(fromMs) },
            },
          },
          {
            $group: { _id: { day: dayOf('$createdAt'), user: '$performedBy' } },
          },
        ]),
        this.dailySolves
          .find({ day: { $gte: from } })
          .select('day user')
          .lean(),
        this.users.aggregate<{ _id: string; count: number }>([
          { $match: { createdAt: { $gte: new Date(fromMs) } } },
          { $group: { _id: dayOf('$createdAt'), count: { $sum: 1 } } },
        ]),
        this.users.estimatedDocumentCount(),
      ]);

    const activeOn = new Map<string, Set<string>>();
    for (const [day, user] of [
      ...[...trained, ...loggedIn].map((r) => [r._id.day, r._id.user] as const),
      ...solvedDaily.map((s) => [s.day, s.user] as const),
    ]) {
      const seen = activeOn.get(day) ?? new Set<string>();
      activeOn.set(day, seen.add(String(user)));
    }
    // day keys are written year first, so they compare as they are
    const within = (day: string, now: boolean) =>
      now ? day >= start : day >= before && day < start;
    const activeIn = (now: boolean) => {
      const people = new Set<string>();
      for (const [day, seen] of activeOn)
        if (within(day, now)) for (const id of seen) people.add(id);
      return people.size;
    };
    const total = <T>(
      rows: T[],
      day: (row: T) => string,
      count: (row: T) => number,
      now: boolean,
    ) => rows.reduce((sum, r) => sum + (within(day(r), now) ? count(r) : 0), 0);
    const pair = (value: (now: boolean) => number) => ({
      now: value(true),
      before: value(false),
    });
    return {
      totalPeople,
      active: pair(activeIn),
      joined: pair((now) =>
        total(
          joined,
          (r) => r._id,
          (r) => r.count,
          now,
        ),
      ),
      sessions: pair((now) =>
        total(
          trained,
          (r) => r._id.day,
          (r) => r.sessions,
          now,
        ),
      ),
      solved: pair((now) =>
        total(
          trained,
          (r) => r._id.day,
          (r) => r.solved,
          now,
        ),
      ),
      activeByDay: Array.from(
        { length: Math.max(days, CHART_DAYS) },
        (_, i) => {
          const day = addUtcDays(chartStart, i);
          return { day, people: activeOn.get(day)?.size ?? 0 };
        },
      ),
    };
  }

  /** What waits for an admin. Counts only: each page says the rest. */
  private async needs(nowMs: number) {
    const [feedback, unconfirmed, leftOpen, failed, ending] = await Promise.all(
      [
        this.feedback.waiting(),
        // the last week: older ones are not coming back for one more email
        this.users.countDocuments({
          email: { $type: 'string' },
          emailVerified: { $ne: true },
          createdAt: {
            $gte: new Date(nowMs - 7 * DAY_MS),
            $lt: new Date(nowMs - HOUR_MS),
          },
        }),
        this.trainings.countDocuments({
          ...AdminTrainingService.filters(nowMs).open,
          endTime: { $lte: nowMs - DAY_MS },
        }),
        this.audit.aggregate<{ _id: Types.ObjectId; times: number }>([
          {
            $match: {
              action: 'LOGIN_FAILED',
              createdAt: { $gte: new Date(nowMs - DAY_MS) },
            },
          },
          { $group: { _id: '$performedBy', times: { $sum: 1 } } },
          { $match: { times: { $gte: MANY_FAILED } } },
          { $sort: { times: -1 } },
        ]),
        this.announcements
          .findOne({
            published: true,
            endsAt: {
              $gt: new Date(nowMs),
              $lte: new Date(nowMs + 2 * DAY_MS),
            },
          })
          .sort({ endsAt: 1 })
          .select('title endsAt')
          .lean(),
      ],
    );
    return {
      feedback,
      unconfirmed,
      leftOpen,
      failedLogins: { people: failed.length, most: failed[0]?.times ?? 0 },
      endingAnnouncement: ending,
    };
  }

  /** Whether each thing the site leans on works, from what this process has seen. */
  async health() {
    const { checks } = await this.healthService.check();
    const at = (ms: number | null) => (ms === null ? null : new Date(ms));
    return {
      now: new Date(),
      since: usage.since,
      database: checks.database as { status: string; latency?: number },
      memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      lists: {
        codeforces: at(fetchCodeforcesProblemset.readAt()),
        atcoder: at(fetchAtcoderCatalog.readAt()),
      },
      mail: {
        configured: mailConfigured(this.config),
        sent: usage.mailSent,
        failed: usage.mailFailed,
        lastFailure: usage.lastMailFailure,
      },
      runner: {
        // without a key only a development server may run code
        configured: Boolean(
          this.config.get('ONLINECOMPILER_API_KEY') ||
          this.config.get('NODE_ENV') !== 'production',
        ),
        runs: usage.runs,
        failed: usage.runsFailed,
        lastFailure: usage.lastRunFailure,
      },
      statementsFailed: listStatementFailures().length,
    };
  }

  /** Reads a judge's problem list again now, whatever its age. */
  async refreshList(judge: Judge) {
    const readAt =
      judge === 'codeforces'
        ? fetchCodeforcesProblemset.readAt
        : fetchAtcoderCatalog.readAt;
    const before = readAt();
    const now = Date.now();
    if (judge === 'codeforces')
      await Promise.all([
        fetchCodeforcesProblemset(now, true).catch(() => null),
        fetchCodeforcesContestStarts().catch(() => null),
      ]);
    else await fetchAtcoderCatalog(now, true).catch(() => null);
    // a failed read keeps the old copy without a word, so compare the time
    if (readAt() === before)
      throw new ServiceUnavailableException(
        'The judge did not answer. The list we have is still in use.',
      );
    return { readAt: new Date(readAt()!) };
  }
}
