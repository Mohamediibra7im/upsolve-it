import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { listStatementFailures } from '../../../common/utils/usage';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import type { UserDocument } from '../../auth/schemas/user.schema';
import {
  DailyProblem,
  DailySolve,
  type DailyProblemDocument,
  type DailySolveDocument,
} from '../../daily/daily.schema';
import {
  ProblemStatement,
  type ProblemStatementDocument,
} from '../../problems/problem-statement.schema';
import { ProblemsService } from '../../problems/problems.service';
import { Room, type RoomMember } from '../../rooms/schemas/room.schema';
import {
  Training,
  type TrainingDocument,
} from '../../trainings/schemas/training.schema';
import {
  addUtcDays,
  toUtcDayKey,
  utcDayKeyToStartMs,
} from '../../trainings/utils/date-key';
import { JUDGES } from '../../upsolve/schemas/judge';
import type { ProblemRefDto } from '../../upsolve/dto/upsolve-problem.dto';
import { nameOf } from '../admin.service';
import {
  DAY_MS,
  isSolved,
  PERSON_FIELDS,
  SCORED,
  SOLVED_COUNT,
} from './shared';

export const SESSION_VIEWS = ['running', 'today', 'open'] as const;
export type SessionView = (typeof SESSION_VIEWS)[number];
/** Sessions in one view, and problems in one list. */
const MAX_ROWS = 60;
const MAX_PROBLEMS = 12;
/** How many days back the daily page lists. */
const DAILY_DAYS = 30;

type Person = {
  _id: Types.ObjectId;
  username?: string;
  codeforcesHandle?: string;
  displayName?: string;
  avatar?: string;
  glyphAvatar?: string;
  rating?: number;
};

@Injectable()
export class AdminTrainingService {
  constructor(
    private readonly auditLogs: AuditLogsService,
    private readonly problems: ProblemsService,
    @InjectModel(Training.name)
    private readonly trainings: Model<TrainingDocument>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
    @InjectModel(DailyProblem.name)
    private readonly dailyProblems: Model<DailyProblemDocument>,
    @InjectModel(DailySolve.name)
    private readonly dailySolves: Model<DailySolveDocument>,
    @InjectModel(ProblemStatement.name)
    private readonly statements: Model<ProblemStatementDocument>,
  ) {}

  /** Running: time left. Left open: time up and never closed. Today: finished since midnight UTC. */
  static filters(nowMs: number) {
    const midnight = utcDayKeyToStartMs(toUtcDayKey(nowMs));
    return {
      running: { status: 'active' as const, endTime: { $gt: nowMs } },
      open: { status: 'active' as const, endTime: { $lte: nowMs } },
      today: { ...SCORED, endTime: { $gte: midnight, $lte: nowMs } },
    };
  }

  async sessions(view: SessionView, nowMs = Date.now()) {
    const filters = AdminTrainingService.filters(nowMs);
    const month = nowMs - 30 * DAY_MS;
    const [rows, running, today, open, modes] = await Promise.all([
      this.trainings
        .find(filters[view])
        // the longest left open first; the others newest first
        .sort(view === 'open' ? { endTime: 1 } : { startTime: -1 })
        .limit(MAX_ROWS)
        .select(
          'user trainingMode startTime endTime status performance roomCode problems.isSolved problems.solvedTime problems.solvedAt',
        )
        .populate<{ user: Person | null }>('user', PERSON_FIELDS)
        .lean(),
      this.trainings.countDocuments(filters.running),
      this.trainings.countDocuments(filters.today),
      this.trainings.countDocuments(filters.open),
      this.trainings.aggregate<{
        _id: string | null;
        sessions: number;
        finished: number;
        solved: number;
        average: number | null;
      }>([
        { $match: { startTime: { $gte: month } } },
        {
          $group: {
            _id: { $ifNull: ['$trainingMode', 'ladder'] },
            sessions: { $sum: 1 },
            finished: {
              $sum: {
                $cond: [{ $in: ['$status', ['active', 'abandoned']] }, 0, 1],
              },
            },
            solved: { $sum: SOLVED_COUNT },
            average: {
              $avg: {
                $cond: [
                  { $in: ['$status', ['active', 'abandoned']] },
                  null,
                  '$performance',
                ],
              },
            },
          },
        },
        { $sort: { sessions: -1 } },
      ]),
    ]);
    return {
      now: nowMs,
      counts: { running, today, open },
      sessions: rows.map((s) => ({
        _id: s._id,
        user: s.user,
        trainingMode: s.trainingMode,
        startTime: s.startTime,
        endTime: s.endTime,
        performance: s.performance,
        roomCode: s.roomCode ?? null,
        problems: s.problems?.length ?? 0,
        solvedCount: s.problems?.filter(isSolved).length ?? 0,
      })),
      /** The last 30 days by mode; the average is over finished sessions only. */
      modes: modes.map(({ _id, average, ...m }) => ({
        mode: _id ?? 'ladder',
        ...m,
        average: Math.round(average ?? 0),
      })),
    };
  }

  /**
   * Closes a session its owner left open. It is given up, not finished: no
   * score, no review and no change to the owner's statistics.
   */
  async endSession(admin: UserDocument, id: Types.ObjectId) {
    const session = await this.trainings
      .findOneAndUpdate(
        { _id: id, status: 'active' },
        { $set: { status: 'abandoned' } },
      )
      .populate<{ user: Person | null }>('user', 'username codeforcesHandle')
      .lean();
    if (!session)
      throw new NotFoundException('That session is not open any more.');
    await this.auditLogs.logAction(
      'END_SESSION',
      'Training',
      admin._id,
      nameOf(admin),
      {
        targetUserId: session.user && String(session.user._id),
        targetUsername: session.user?.username,
        targetHandle: session.user?.codeforcesHandle,
        mode: session.trainingMode,
      },
      id,
    );
    return { message: 'Session ended' };
  }

  /** Every room there is: Mongo removes one two days after it was made. */
  async roomList(nowMs = Date.now()) {
    const rows = await this.rooms
      .find()
      .sort({ createdAt: -1 })
      .limit(MAX_ROWS)
      .select('-customRatings -endVote')
      .populate<{ host: Person | null }>('host', PERSON_FIELDS)
      .populate<{
        members: (Omit<RoomMember, 'user'> & { user: Person | null })[];
      }>('members.user', PERSON_FIELDS)
      .lean();
    return {
      now: nowMs,
      rooms: rows.map((r) => ({
        code: r.code,
        host: r.host,
        mode: r.trainingMode,
        level: r.level,
        durationMinutes: r.durationMinutes,
        // a running room is over once its time is up, whatever is stored
        status:
          r.status === 'running' && r.endTime !== null && r.endTime <= nowMs
            ? ('ended' as const)
            : r.status,
        startTime: r.startTime,
        endTime: r.endTime,
        endedBy: r.endedBy ?? null,
        createdAt: r.createdAt,
        problems: r.problems.map((p) => ({
          judge: p.judge ?? 'codeforces',
          contestId: p.contestId,
          index: p.index,
          name: p.name,
          rating: p.rating,
          url: p.url,
        })),
        members: r.members
          .map((m) => ({
            user: m.user,
            solved: m.solved.length,
            tried: m.tried.length,
            left: Boolean(m.leftAt),
          }))
          .sort((a, b) => b.solved - a.solved),
      })),
    };
  }

  /** One day's two problems with who solved them, and the days before it. */
  async daily(day: string | undefined, nowMs = Date.now()) {
    const today = toUtcDayKey(nowMs);
    const shown = day && day < today ? day : today;
    const since = addUtcDays(today, 1 - DAILY_DAYS);
    const [problems, solves, counts, first] = await Promise.all([
      this.dailyProblems.find({ day: shown }).lean(),
      this.dailySolves
        .find({ day: shown })
        .sort({ solvedAt: 1 })
        .limit(100)
        .populate<{ user: Person | null }>('user', PERSON_FIELDS)
        .lean(),
      this.dailySolves.aggregate<{
        _id: { day: string; judge: string };
        count: number;
      }>([
        { $match: { $or: [{ day: shown }, { day: { $gte: since } }] } },
        {
          $group: { _id: { day: '$day', judge: '$judge' }, count: { $sum: 1 } },
        },
      ]),
      this.dailyProblems.findOne().sort({ day: 1 }).select('day').lean(),
    ]);
    const countOf = (key: string, judge?: string) =>
      counts
        .filter((c) => c._id.day === key && (!judge || c._id.judge === judge))
        .reduce((sum, c) => sum + c.count, 0);
    return {
      today,
      day: shown,
      firstDay: first?.day ?? null,
      problems: JUDGES.flatMap((judge) =>
        problems
          .filter((p) => p.judge === judge)
          .map((p) => ({
            judge,
            contestId: p.contestId,
            index: p.index,
            name: p.name,
            rating: p.rating,
            url: p.url,
            solved: countOf(shown, judge),
          })),
      ),
      solvers: solves.flatMap(({ user, judge, solvedAt }) =>
        user ? [{ user, judge, solvedAt }] : [],
      ),
      days: Array.from({ length: DAILY_DAYS }, (_, i) => {
        const key = addUtcDays(since, i);
        return { day: key, solved: countOf(key) };
      }),
    };
  }

  /** What the sessions of a period say about their problems. */
  async insights(days: number, nowMs = Date.now()) {
    const perProblem = await this.trainings.aggregate<{
      _id: { judge: string; contestId: number | string; index: string };
      name: string;
      rating: number;
      url: string;
      shown: number;
      solved: number;
      failed: number;
      skipped: number;
    }>([
      // a running session's problems have not been skipped yet
      {
        $match: {
          startTime: { $gte: nowMs - days * DAY_MS },
          status: { $ne: 'active' },
        },
      },
      { $unwind: '$problems' },
      {
        $project: {
          p: '$problems',
          solved: {
            $or: [
              { $eq: ['$problems.isSolved', true] },
              { $ne: [{ $ifNull: ['$problems.solvedTime', null] }, null] },
              { $ne: [{ $ifNull: ['$problems.solvedAt', null] }, null] },
            ],
          },
          tried: { $gt: [{ $ifNull: ['$problems.attempts', 0] }, 0] },
        },
      },
      {
        $group: {
          _id: {
            judge: { $ifNull: ['$p.judge', 'codeforces'] },
            contestId: '$p.contestId',
            index: '$p.index',
          },
          name: { $first: '$p.name' },
          rating: { $first: '$p.rating' },
          url: { $first: '$p.url' },
          shown: { $sum: 1 },
          solved: { $sum: { $cond: ['$solved', 1, 0] } },
          failed: {
            $sum: {
              $cond: [{ $and: [{ $not: ['$solved'] }, '$tried'] }, 1, 0],
            },
          },
          skipped: {
            $sum: {
              $cond: [
                { $and: [{ $not: ['$solved'] }, { $not: ['$tried'] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);
    const rows = perProblem.map(({ _id, ...p }) => ({ ..._id, ...p }));
    const top = (by: 'failed' | 'skipped') =>
      rows
        .filter((p) => p[by] > 0)
        .sort((a, b) => b[by] - a[by] || b.shown - a.shown)
        .slice(0, MAX_PROBLEMS);
    return {
      days,
      problems: rows.length,
      failed: top('failed'),
      skipped: top('skipped'),
      /** Since the last restart: see common/utils/usage. */
      unreadable: listStatementFailures().slice(0, MAX_PROBLEMS * 2),
      statements: await this.statements.estimatedDocumentCount(),
    };
  }

  async clearStatement(admin: UserDocument, ref: ProblemRefDto) {
    const { judge = 'codeforces', contestId, index } = ref;
    const result = await this.problems.clear(judge, contestId, index);
    await this.auditLogs.logAction(
      'CLEAR_STATEMENT',
      'ProblemStatement',
      admin._id,
      nameOf(admin),
      { problem: `${judge} ${contestId}${index}` },
    );
    return result;
  }
}
