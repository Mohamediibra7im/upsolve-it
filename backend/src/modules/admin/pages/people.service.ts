import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import {
  AuditLog,
  type AuditLogDocument,
} from '../../audit-logs/schemas/audit-log.schema';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { AuthService, EMAIL_CODE_LIFETIME_MS } from '../../auth/auth.service';
import {
  RefreshToken,
  type RefreshTokenDocument,
} from '../../auth/schemas/refresh-token.schema';
import { User, type UserDocument } from '../../auth/schemas/user.schema';
import { dailyStreak } from '../../daily/daily.logic';
import { DailySolve, type DailySolveDocument } from '../../daily/daily.schema';
import { PresenceService } from '../../presence/presence.service';
import {
  Training,
  type TrainingDocument,
} from '../../trainings/schemas/training.schema';
import { toUtcDayKey } from '../../trainings/utils/date-key';
import {
  UpsolvedProblem,
  type UpsolvedProblemDocument,
} from '../../upsolve/schemas/upsolved-problem.schema';
import { AdminService, nameOf } from '../admin.service';
import {
  DAY_MS,
  HOUR_MS,
  isSolved,
  PERSON_FIELDS,
  SCORED,
  SOLVED_COUNT,
} from './shared';

/** People per page of the stuck list. */
const STUCK_PAGE = 12;
/** The most one list of a page holds; the page shows a few at a time. */
const MAX_LIST = 100;

export type StuckKind = 'email' | 'session';

@Injectable()
export class AdminPeopleService {
  constructor(
    private readonly admin: AdminService,
    private readonly auth: AuthService,
    private readonly auditLogs: AuditLogsService,
    private readonly presence: PresenceService,
    @InjectModel(User.name) private readonly users: Model<UserDocument>,
    @InjectModel(Training.name)
    private readonly trainings: Model<TrainingDocument>,
    @InjectModel(UpsolvedProblem.name)
    private readonly upsolves: Model<UpsolvedProblemDocument>,
    @InjectModel(DailySolve.name)
    private readonly dailySolves: Model<DailySolveDocument>,
    @InjectModel(RefreshToken.name)
    private readonly logins: Model<RefreshTokenDocument>,
    @InjectModel(AuditLog.name)
    private readonly audit: Model<AuditLogDocument>,
  ) {}

  /** Everyone, with the daily streak each of them is on. */
  async list() {
    const today = toUtcDayKey(Date.now());
    const [{ users, total }, solves] = await Promise.all([
      this.admin.listUsers(),
      this.dailySolves.aggregate<{ _id: Types.ObjectId; days: string[] }>([
        { $group: { _id: '$user', days: { $push: '$day' } } },
      ]),
    ]);
    const streaks = new Map(
      solves.map((s) => [String(s._id), dailyStreak(s.days, today).current]),
    );
    return {
      users: users.map((u) => ({
        ...u,
        streak: streaks.get(String(u._id)) ?? 0,
      })),
      total,
    };
  }

  /**
   * One account on one page. Every field is named here on purpose: hashes,
   * codes and tokens never leave the server, whoever asks.
   */
  async user(userId: string) {
    if (!Types.ObjectId.isValid(userId))
      throw new NotFoundException('User not found');
    const id = new Types.ObjectId(userId);
    const u = await this.users
      .findById(id)
      .select(
        `${PERSON_FIELDS} email emailVerified pendingEmail emailCodeExpiry organization rank maxRating maxRank role isVerified atcoderVerified locked weeklyReminder lastReminderAt publicProfile links.atcoder createdAt lastSyncTime lastSeenAt`,
      )
      .lean();
    if (!u) throw new NotFoundException('User not found');

    const now = Date.now();
    const [sessions, totals, queued, upsolved, days, logins, events] =
      await Promise.all([
        this.trainings
          .find({ user: id })
          .sort({ startTime: -1 })
          .limit(MAX_LIST)
          .select(
            'trainingMode startTime endTime status performance problems.isSolved problems.solvedTime problems.solvedAt',
          )
          .lean(),
        this.trainings.aggregate<{
          sessions: number;
          solved: number;
          average: number | null;
        }>([
          { $match: { user: id } },
          {
            $group: {
              _id: null,
              sessions: { $sum: 1 },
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
        ]),
        this.upsolves.countDocuments({ user: id, solvedTime: null }),
        this.upsolves.countDocuments({ user: id, solvedTime: { $ne: null } }),
        this.dailySolves.find({ user: id }).select('day').lean(),
        this.logins
          .find({
            userId: id,
            revoked: false,
            expiresAt: { $gt: new Date(now) },
          })
          .sort({ createdAt: -1 })
          .limit(20)
          .select('deviceInfo ipAddress createdAt expiresAt')
          .lean<
            {
              _id: Types.ObjectId;
              deviceInfo?: string;
              ipAddress?: string;
              createdAt: Date;
              expiresAt: Date;
            }[]
          >(),
        this.auditLogs.aboutUser(id, MAX_LIST),
      ]);
    const { emailCodeExpiry, ...user } = u;
    return {
      user: {
        ...user,
        online: this.presence.isOnline(userId),
        emailSentAt: emailCodeExpiry
          ? emailCodeExpiry - EMAIL_CODE_LIFETIME_MS
          : null,
      },
      totals: {
        sessions: totals[0]?.sessions ?? 0,
        solved: totals[0]?.solved ?? 0,
        average: Math.round(totals[0]?.average ?? 0),
        queued,
        upsolved,
      },
      streak: dailyStreak(
        days.map((d) => d.day),
        toUtcDayKey(now),
      ),
      sessions: sessions.map(({ problems, ...s }) => ({
        ...s,
        problems: problems?.length ?? 0,
        solvedCount: problems?.filter(isSolved).length ?? 0,
      })),
      logins,
      events,
    };
  }

  /**
   * People who signed up and stopped: an address that was never confirmed, or
   * an account that never finished one session. An hour of grace, so nobody is
   * listed while still typing the code.
   */
  async stuck(kind: StuckKind, page: number) {
    const before = new Date(Date.now() - HOUR_MS);
    // ponytail: every account that finished a session, by id, in one query;
    // fine for thousands, store a flag on the account if it grows past that
    const finished = await this.trainings.distinct('user', SCORED);
    const filters = {
      email: {
        email: { $type: 'string' as const },
        emailVerified: { $ne: true },
        createdAt: { $lt: before },
      },
      session: {
        _id: { $nin: finished },
        role: { $ne: 'admin' as const },
        createdAt: { $lt: before },
        $or: [
          { emailVerified: true },
          { isVerified: true },
          { atcoderVerified: true },
        ],
      },
    };
    const [rows, email, session] = await Promise.all([
      this.users
        .find(filters[kind])
        .sort({ createdAt: -1 })
        .skip((page - 1) * STUCK_PAGE)
        .limit(STUCK_PAGE)
        .select(
          `${PERSON_FIELDS} email emailVerified isVerified atcoderVerified emailCodeExpiry locked createdAt lastSeenAt`,
        )
        .lean(),
      this.users.countDocuments(filters.email),
      this.users.countDocuments(filters.session),
    ]);
    const started = await this.trainings.aggregate<{
      _id: Types.ObjectId;
      count: number;
    }>([
      { $match: { user: { $in: rows.map((r) => r._id) } } },
      { $group: { _id: '$user', count: { $sum: 1 } } },
    ]);
    return {
      counts: { email, session },
      page,
      pageSize: STUCK_PAGE,
      people: rows.map(({ emailCodeExpiry, ...u }) => ({
        ...u,
        emailSentAt: emailCodeExpiry
          ? emailCodeExpiry - EMAIL_CODE_LIFETIME_MS
          : null,
        sessionsStarted: started.find((s) => s._id.equals(u._id))?.count ?? 0,
      })),
    };
  }

  /** Mails a new confirmation code to an account that is waiting for one. */
  async resendEmail(admin: UserDocument, userId: string) {
    if (!Types.ObjectId.isValid(userId))
      throw new NotFoundException('User not found');
    const target = await this.users.findById(userId);
    if (!target) throw new NotFoundException('User not found');
    if (target.locked)
      throw new ForbiddenException('Unlock this account first.');
    await this.auth.resendEmailCode(target);
    await this.auditLogs.logAction(
      'SEND_EMAIL_CODE',
      'User',
      admin._id,
      nameOf(admin),
      {
        targetUserId: userId,
        targetUsername: target.username,
        targetHandle: target.codeforcesHandle,
      },
      userId,
    );
    return { message: 'Email sent' };
  }

  /** Failed log-ins, changed passwords, open log-ins and locked accounts. */
  async security(nowMs = Date.now()) {
    const week = new Date(nowMs - 7 * DAY_MS);
    const open = { revoked: false, expiresAt: { $gt: new Date(nowMs) } };
    const [failed, changes, logins, openLogins, locked] = await Promise.all([
      this.audit.aggregate<{
        _id: Types.ObjectId;
        times: number;
        last: Date;
        ips: (string | null)[];
      }>([
        { $match: { action: 'LOGIN_FAILED', createdAt: { $gte: week } } },
        {
          $group: {
            _id: '$performedBy',
            times: { $sum: 1 },
            last: { $max: '$createdAt' },
            ips: { $addToSet: '$details.ip' },
          },
        },
        { $sort: { times: -1, last: -1 } },
        { $limit: MAX_LIST },
      ]),
      this.audit
        .find({
          action: {
            $in: [
              'PASSWORD_RESET',
              'PASSWORD_CHANGED',
              'EMAIL_CHANGED',
              'HANDLE_CHANGED',
              'HANDLE_REMOVED',
            ],
          },
        })
        .sort({ createdAt: -1 })
        .limit(MAX_LIST)
        .select('action performedBy performedByHandle createdAt')
        .lean(),
      this.logins.aggregate<{
        _id: Types.ObjectId;
        count: number;
        last: Date;
      }>([
        { $match: open },
        {
          $group: {
            _id: '$userId',
            count: { $sum: 1 },
            last: { $max: '$createdAt' },
          },
        },
        { $sort: { count: -1, last: -1 } },
        { $limit: MAX_LIST },
      ]),
      this.logins.countDocuments(open),
      this.users
        .find({ locked: true })
        .select(`${PERSON_FIELDS} role lastSeenAt`)
        .sort({ username: 1 })
        .limit(MAX_LIST)
        .lean(),
    ]);
    const people = await this.peopleById([
      ...failed.map((f) => f._id),
      ...changes.map((c) => c.performedBy),
      ...logins.map((l) => l._id),
    ]);
    // an account that has since been deleted has nothing left to act on
    const known = <T>(rows: T[], id: (row: T) => Types.ObjectId) =>
      rows.flatMap((row) => {
        const user = people.get(String(id(row)));
        return user ? [{ ...row, user }] : [];
      });
    return {
      failed: known(failed, (f) => f._id).map(({ user, times, last, ips }) => ({
        user,
        times,
        last,
        addresses: ips.length,
      })),
      changes: known(changes, (c) => c.performedBy).map(
        ({ user, action, createdAt }) => ({ user, action, at: createdAt }),
      ),
      logins: known(logins, (l) => l._id).map(({ user, count, last }) => ({
        user,
        count,
        last,
      })),
      openLogins,
      locked,
    };
  }

  private async peopleById(ids: Types.ObjectId[]) {
    const rows = await this.users
      .find({ _id: { $in: ids } })
      .select(`${PERSON_FIELDS} role locked`)
      .lean();
    return new Map(rows.map((r) => [String(r._id), r]));
  }
}
