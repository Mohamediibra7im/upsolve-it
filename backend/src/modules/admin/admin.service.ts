import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import {
  Model,
  Types,
  type AnyBulkWriteOperation,
  type Connection,
} from 'mongoose';
import { PresenceService } from '../presence/presence.service';
import { AuthService } from '../auth/auth.service';
import { User, type UserDocument } from '../auth/schemas/user.schema';
import {
  Training,
  type TrainingDocument,
  type TrainingProblemStored,
} from '../trainings/schemas/training.schema';
import {
  UpsolvedProblem,
  type UpsolvedProblemDocument,
} from '../upsolve/schemas/upsolved-problem.schema';
import {
  AuditLogsService,
  type AuditLogFilters,
} from '../audit-logs/audit-logs.service';
import { TransactionsService } from '../../common/database/transactions.module';
import { UserStats } from '../trainings/schemas/user-stats.schema';
import { DismissedUpsolve } from '../upsolve/schemas/dismissed-upsolve.schema';
import { Friendship } from '../friends/schemas/friendship.schema';
import { FriendRequest } from '../friends/schemas/friend-request.schema';
import { RefreshToken } from '../auth/schemas/refresh-token.schema';
import { PasswordResetChallenge } from '../auth/schemas/password-reset-challenge.schema';
import { averageEffectiveProblemRatingForSession } from '../trainings/utils/session-performance';
import { getRankFromRating } from '../../common/utils/rating';
import { fetchCodeforcesUserInfo } from '../../common/utils/codeforces-api';

/**
 * Everything that belongs to one account, by collection: what goes with it
 * when it is deleted. A new collection that stores a user's own data belongs
 * in this list. The audit trail is not here on purpose: it stays.
 */
const OWNED_BY_USER: [model: string, filter: (id: Types.ObjectId) => object][] =
  [
    [Training.name, (id) => ({ user: id })],
    [UserStats.name, (id) => ({ user: id })],
    [UpsolvedProblem.name, (id) => ({ user: id })],
    [DismissedUpsolve.name, (id) => ({ user: id })],
    [
      Friendship.name,
      (id) => ({ $or: [{ userLower: id }, { userHigher: id }] }),
    ],
    [FriendRequest.name, (id) => ({ $or: [{ fromUser: id }, { toUser: id }] })],
    [RefreshToken.name, (id) => ({ userId: id })],
    [PasswordResetChallenge.name, (id) => ({ userId: id })],
  ];

/** What the audit trail calls the admin who acted. */
const nameOf = (u: UserDocument) =>
  u.username || u.codeforcesHandle || String(u._id);

const LIST_FIELDS =
  'username email codeforcesHandle links.atcoder role rating rank avatar glyphAvatar createdAt isVerified locked lastSeenAt';

/** How far back the overview's charts reach. */
export const STAT_RANGES = [7, 30, 90] as const;
export type StatRange = (typeof STAT_RANGES)[number];

@Injectable()
export class AdminService {
  private statsCache = new Map<number, { data: any; expiresAt: number }>();

  constructor(
    private readonly auth: AuthService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Training.name)
    private readonly trainingModel: Model<TrainingDocument>,
    @InjectModel(UpsolvedProblem.name)
    private readonly upsolveModel: Model<UpsolvedProblemDocument>,
    private readonly auditLogs: AuditLogsService,
    private readonly transactions: TransactionsService,
    @InjectConnection() private readonly connection: Connection,
    private readonly presence: PresenceService,
  ) {}

  /** Public — returns only the total number of registered users. */
  async getUserCount(): Promise<{ count: number }> {
    const count = await this.userModel.countDocuments();
    return { count };
  }

  async stats(days: StatRange = 7) {
    const now = Date.now();
    const cached = this.statsCache.get(days);
    if (cached && cached.expiresAt > now) return cached.data;

    const { thirtyDaysAgo, trendStart, trendStartMs } =
      this.getDateBoundaries(days);
    const dayAgo = now - 24 * 60 * 60 * 1000;
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;

    const solvedProblemsExpression = this.getSolvedExpression();

    const [
      userStats,
      trainingStats,
      upsolveStats,
      ratingBandsRaw,
      trainingModesRaw,
      userTrendRaw,
      trainingTrendRaw,
      upsolveTrendRaw,
      activeTrainingUsers,
      activeUpsolveUsers,
      dailyUsers,
      weeklyUsers,
      judgesRaw,
      topUsersRaw,
    ] = await Promise.all([
      this.userModel.aggregate([
        {
          $group: {
            _id: null,
            totalUsers: { $sum: 1 },
            adminUsers: {
              $sum: { $cond: [{ $eq: ['$role', 'admin'] }, 1, 0] },
            },
            recentlyJoinedUsers: {
              $sum: { $cond: [{ $gte: ['$createdAt', thirtyDaysAgo] }, 1, 0] },
            },
            verifiedUsers: {
              $sum: { $cond: [{ $eq: ['$isVerified', true] }, 1, 0] },
            },
            averageRating: {
              $avg: {
                $cond: [{ $gt: ['$rating', 0] }, '$rating', null],
              },
            },
          },
        },
      ]),
      this.trainingModel.aggregate([
        {
          $group: {
            _id: null,
            totalTrainings: { $sum: 1 },
            completedTrainings: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
            },
            activeTrainings: {
              $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
            },
            abandonedTrainings: {
              $sum: { $cond: [{ $eq: ['$status', 'abandoned'] }, 1, 0] },
            },
            totalTrainingProblems: {
              $sum: { $size: { $ifNull: ['$problems', []] } },
            },
            solvedTrainingProblems: { $sum: solvedProblemsExpression },
            averagePerformance: { $avg: '$performance' },
            bestPerformance: { $max: '$performance' },
          },
        },
      ]),
      this.upsolveModel.aggregate([
        {
          $group: {
            _id: null,
            totalUpsolvedProblems: { $sum: 1 },
            completedUpsolves: {
              $sum: {
                $cond: [
                  { $ne: [{ $ifNull: ['$solvedTime', null] }, null] },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      this.userModel.aggregate<{ _id: string; count: number }>([
        {
          $project: {
            band: {
              $switch: {
                branches: [
                  {
                    case: { $lte: [{ $ifNull: ['$rating', 0] }, 0] },
                    then: 'Unrated',
                  },
                  {
                    case: { $lt: [{ $ifNull: ['$rating', 0] }, 1200] },
                    then: '<1200',
                  },
                  {
                    case: { $lt: [{ $ifNull: ['$rating', 0] }, 1400] },
                    then: '1200-1399',
                  },
                  {
                    case: { $lt: [{ $ifNull: ['$rating', 0] }, 1600] },
                    then: '1400-1599',
                  },
                  {
                    case: { $lt: [{ $ifNull: ['$rating', 0] }, 1900] },
                    then: '1600-1899',
                  },
                  {
                    case: { $lt: [{ $ifNull: ['$rating', 0] }, 2100] },
                    then: '1900-2099',
                  },
                  {
                    case: { $lt: [{ $ifNull: ['$rating', 0] }, 2400] },
                    then: '2100-2399',
                  },
                ],
                default: '2400+',
              },
            },
          },
        },
        { $group: { _id: '$band', count: { $sum: 1 } } },
      ]),
      this.trainingModel.aggregate<{
        _id: string | null;
        sessions: number;
        solved: number;
      }>([
        {
          $group: {
            _id: '$trainingMode',
            sessions: { $sum: 1 },
            solved: { $sum: solvedProblemsExpression },
          },
        },
        { $sort: { sessions: -1 } },
      ]),
      this.userModel.aggregate<{ _id: string; users: number }>([
        { $match: { createdAt: { $gte: trendStart } } },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            users: { $sum: 1 },
          },
        },
      ]),
      this.trainingModel.aggregate<{ _id: string; sessions: number }>([
        { $match: { startTime: { $gte: trendStartMs } } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: '%Y-%m-%d',
                date: { $toDate: '$startTime' },
              },
            },
            sessions: { $sum: 1 },
          },
        },
      ]),
      this.upsolveModel.aggregate<{ _id: string; upsolves: number }>([
        { $match: { createdAt: { $gte: trendStart } } },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            upsolves: { $sum: 1 },
          },
        },
      ]),
      this.trainingModel.distinct('user', {
        startTime: { $gte: thirtyDaysAgo.getTime() },
      }),
      this.upsolveModel.distinct('user', {
        $or: [
          { createdAt: { $gte: thirtyDaysAgo } },
          { solvedTime: { $gte: thirtyDaysAgo.getTime() } },
        ],
      }),
      // active means started a session: the same rule for a day and a week
      this.trainingModel.distinct('user', { startTime: { $gte: dayAgo } }),
      this.trainingModel.distinct('user', { startTime: { $gte: weekAgo } }),
      this.userModel.aggregate<{
        codeforces: number;
        atcoder: number;
        both: number;
      }>([
        {
          $project: {
            cf: { $eq: [{ $type: '$codeforcesHandle' }, 'string'] },
            ac: {
              $gt: [{ $strLenCP: { $ifNull: ['$links.atcoder', ''] } }, 0],
            },
          },
        },
        {
          $group: {
            _id: null,
            codeforces: { $sum: { $cond: ['$cf', 1, 0] } },
            atcoder: { $sum: { $cond: ['$ac', 1, 0] } },
            both: { $sum: { $cond: [{ $and: ['$cf', '$ac'] }, 1, 0] } },
          },
        },
      ]),
      this.trainingModel.aggregate<{
        _id: Types.ObjectId;
        sessions: number;
        solved: number;
      }>([
        { $match: { startTime: { $gte: thirtyDaysAgo.getTime() } } },
        {
          $group: {
            _id: '$user',
            sessions: { $sum: 1 },
            solved: { $sum: solvedProblemsExpression },
          },
        },
        { $sort: { solved: -1, sessions: -1 } },
        { $limit: 5 },
      ]),
    ]);
    const topPeople = await this.userModel
      .find({ _id: { $in: topUsersRaw.map((r) => r._id) } })
      .select('username codeforcesHandle rating avatar glyphAvatar')
      .lean();
    const topUsers = topUsersRaw.flatMap((row) => {
      const person = topPeople.find((p) => p._id.equals(row._id));
      return person
        ? [{ ...person, sessions: row.sessions, solved: row.solved }]
        : [];
    });

    const userTotals = userStats[0] ?? {};
    const trainingTotals = trainingStats[0] ?? {};
    const upsolveTotals = upsolveStats[0] ?? {};
    const totalUsers = userTotals.totalUsers ?? 0;
    const adminUsers = userTotals.adminUsers ?? 0;
    const totalTrainingProblems = trainingTotals.totalTrainingProblems ?? 0;
    const solvedTrainingProblems = trainingTotals.solvedTrainingProblems ?? 0;
    const totalUpsolvedProblems = upsolveTotals.totalUpsolvedProblems ?? 0;
    const completedUpsolves = upsolveTotals.completedUpsolves ?? 0;

    const ratingBands = this.buildRatingBands(ratingBandsRaw);

    const trainingModes = this.buildTrainingModes(trainingModesRaw);

    const activityTrend = this.buildActivityTrend(
      days,
      trendStart,
      userTrendRaw,
      trainingTrendRaw,
      upsolveTrendRaw,
    );

    const activeUserIds = new Set([
      ...activeTrainingUsers.map((id) => String(id)),
      ...activeUpsolveUsers.map((id) => String(id)),
    ]);

    const result = {
      totalUsers,
      adminUsers,
      regularUsers: Math.max(totalUsers - adminUsers, 0),
      recentlyJoinedUsers: userTotals.recentlyJoinedUsers ?? 0,
      verifiedUsers: userTotals.verifiedUsers ?? 0,
      unverifiedUsers: Math.max(
        totalUsers - (userTotals.verifiedUsers ?? 0),
        0,
      ),
      activeUsers: activeUserIds.size,
      dailyActiveUsers: dailyUsers.length,
      weeklyActiveUsers: weeklyUsers.length,
      judges: judgesRaw[0] ?? { codeforces: 0, atcoder: 0, both: 0 },
      topUsers,
      days,
      averageRating: Math.round(Number(userTotals.averageRating) || 0),
      totalTrainings: trainingTotals.totalTrainings ?? 0,
      completedTrainings: trainingTotals.completedTrainings ?? 0,
      activeTrainings: trainingTotals.activeTrainings ?? 0,
      abandonedTrainings: trainingTotals.abandonedTrainings ?? 0,
      totalTrainingProblems,
      solvedTrainingProblems,
      solvingRate:
        totalTrainingProblems > 0
          ? Math.round((solvedTrainingProblems / totalTrainingProblems) * 100)
          : 0,
      averagePerformance: Math.round(
        Number(trainingTotals.averagePerformance) || 0,
      ),
      bestPerformance: Math.round(Number(trainingTotals.bestPerformance) || 0),
      totalUpsolvedProblems,
      completedUpsolves,
      upsolveSolveRate:
        totalUpsolvedProblems > 0
          ? Math.round((completedUpsolves / totalUpsolvedProblems) * 100)
          : 0,
      ratingBands,
      trainingModes,
      activityTrend,
    };

    this.statsCache.set(days, { data: result, expiresAt: Date.now() + 30_000 });
    return result;
  }

  private getDateBoundaries(days: number) {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const trendStart = new Date(now);
    trendStart.setUTCHours(0, 0, 0, 0);
    trendStart.setUTCDate(trendStart.getUTCDate() - (days - 1));
    const trendStartMs = trendStart.getTime();
    return { now, thirtyDaysAgo, trendStart, trendStartMs };
  }

  private getSolvedExpression() {
    return {
      $size: {
        $filter: {
          input: { $ifNull: ['$problems', []] },
          as: 'problem',
          cond: {
            $or: [
              { $eq: ['$$problem.isSolved', true] },
              { $ne: [{ $ifNull: ['$$problem.solvedTime', null] }, null] },
              { $ne: [{ $ifNull: ['$$problem.solvedAt', null] }, null] },
            ],
          },
        },
      },
    };
  }

  private buildRatingBands(ratingBandsRaw: { _id: string; count: number }[]) {
    const ratingBandOrder = [
      'Unrated',
      '<1200',
      '1200-1399',
      '1400-1599',
      '1600-1899',
      '1900-2099',
      '2100-2399',
      '2400+',
    ];
    const ratingBandMap = new Map(
      ratingBandsRaw.map((band) => [band._id, band.count]),
    );
    return ratingBandOrder.map((label) => ({
      label,
      count: ratingBandMap.get(label) ?? 0,
    }));
  }

  private buildTrainingModes(
    trainingModesRaw: {
      _id: string | null;
      sessions: number;
      solved: number;
    }[],
  ) {
    const modeOrder = ['ladder', 'weakness', 'speed', 'contest', 'endurance'];
    // sessions saved before modes existed have no mode: they were ladder
    const modeMap = new Map<string, { sessions: number; solved: number }>();
    for (const row of trainingModesRaw) {
      const key = row._id ?? 'ladder';
      const sum = modeMap.get(key) ?? { sessions: 0, solved: 0 };
      sum.sessions += row.sessions ?? 0;
      sum.solved += row.solved ?? 0;
      modeMap.set(key, sum);
    }
    return modeOrder.map((mode) => {
      const modeStats = modeMap.get(mode) ?? { sessions: 0, solved: 0 };
      return {
        mode,
        label: mode.charAt(0).toUpperCase() + mode.slice(1),
        sessions: modeStats.sessions,
        solved: modeStats.solved,
      };
    });
  }

  private buildActivityTrend(
    days: number,
    trendStart: Date,
    userTrend: { _id: string; users: number }[],
    trainingTrend: { _id: string; sessions: number }[],
    upsolveTrend: { _id: string; upsolves: number }[],
  ) {
    const trendMap = new Map<
      string,
      {
        date: string;
        label: string;
        users: number;
        sessions: number;
        upsolves: number;
      }
    >();
    for (let index = 0; index < days; index += 1) {
      const date = new Date(trendStart);
      date.setUTCDate(trendStart.getUTCDate() + index);
      const dateKey = date.toISOString().slice(0, 10);
      trendMap.set(dateKey, {
        date: dateKey,
        label: date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        }),
        users: 0,
        sessions: 0,
        upsolves: 0,
      });
    }
    for (const row of userTrend) {
      const bucket = trendMap.get(row._id);
      if (bucket) bucket.users = row.users ?? 0;
    }
    for (const row of trainingTrend) {
      const bucket = trendMap.get(row._id);
      if (bucket) bucket.sessions = row.sessions ?? 0;
    }
    for (const row of upsolveTrend) {
      const bucket = trendMap.get(row._id);
      if (bucket) bucket.upsolves = row.upsolves ?? 0;
    }
    return Array.from(trendMap.values());
  }

  // ponytail: skip countDocuments when limit=0 (returns all), lean() avoids Mongoose hydration
  async listUsers(page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const returnAll = limit === 0;

    const usersQuery = this.userModel
      .find({})
      .select(LIST_FIELDS)
      .sort({ createdAt: -1 })
      .lean();

    // ponytail: last login and last session for everyone in two grouped
    // queries; fine for thousands of users, page them if that grows
    const [rows, total, lastLogin, lastSession] = await Promise.all([
      // a hard cap even when all are asked for, so memory stays bounded
      returnAll ? usersQuery.limit(5000) : usersQuery.skip(skip).limit(limit),
      returnAll ? Promise.resolve(0) : this.userModel.countDocuments({}),
      this.auditLogs.lastByUser('LOGIN'),
      this.trainingModel
        .aggregate<{ _id: Types.ObjectId; at: number }>([
          { $group: { _id: '$user', at: { $max: '$startTime' } } },
        ])
        .then((r) => new Map(r.map((x) => [String(x._id), x.at]))),
    ]);
    const users = rows.map((u) => ({
      ...u,
      lastLoginAt: lastLogin.get(String(u._id)) ?? null,
      lastSessionAt: lastSession.get(String(u._id)) ?? null,
      online: this.presence.isOnline(String(u._id)),
    }));
    return returnAll
      ? { users, total: users.length, page: 1, limit: 0 }
      : { users, total, page, limit };
  }

  async updateUserRole(
    admin: UserDocument,
    userId: string,
    role: 'admin' | 'user',
  ) {
    if (admin._id.equals(userId) && role !== 'admin') {
      throw new ForbiddenException(
        'You cannot remove your own admin privileges',
      );
    }
    const target = await this.userModel.findById(userId).select('role');
    if (!target) throw new NotFoundException('User not found');
    const previousRole = target.role;

    const updatedUser = await this.userModel
      .findByIdAndUpdate(userId, { role }, { returnDocument: 'after' })
      .select(LIST_FIELDS);
    if (!updatedUser) throw new NotFoundException('User not found');
    this.statsCache.clear();

    // a socket remembers the role it opened with; reopening re-reads it
    this.presence.kick(userId);
    if (previousRole !== role)
      await this.auditLogs.logAction(
        'UPDATE_ROLE',
        'User',
        admin._id,
        nameOf(admin),
        { userId, newRole: role, previousRole },
        userId,
      );

    return {
      message: `User role updated to ${role}`,
      user: updatedUser,
    };
  }

  async userStats(userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new NotFoundException('User not found');
    }
    const uid = new Types.ObjectId(userId);

    const user = await this.userModel.findById(uid);
    if (!user) throw new NotFoundException('User not found');

    /** Match ObjectId field exactly — same as TrainingsService.listTrainings */
    const trainings = await this.trainingModel
      .find({ user: uid })
      .sort({ startTime: -1 });
    const upsolvedProblems = await this.upsolveModel.find({ user: uid });

    const totalSessions = trainings.length;
    const totalProblems = trainings.reduce(
      (acc, session) => acc + session.problems.length,
      0,
    );
    const solvedProblems = trainings.reduce(
      (acc, session) =>
        acc +
        session.problems.filter(
          (p: TrainingProblemStored) =>
            p.isSolved || (p.solvedTime !== null && p.solvedTime !== undefined),
        ).length,
      0,
    );
    const upsolvedCount = upsolvedProblems.length;
    const upsolvedSolvedCount = upsolvedProblems.filter(
      (p) => p.solvedTime !== null && p.solvedTime !== undefined,
    ).length;

    const averagePerformance =
      totalSessions > 0
        ? Math.round(
            trainings.reduce((acc, session) => acc + session.performance, 0) /
              totalSessions,
          )
        : 0;

    const bestPerformance =
      totalSessions > 0
        ? Math.max(...trainings.map((session) => session.performance))
        : 0;

    const worstPerformance =
      totalSessions > 0
        ? Math.min(...trainings.map((session) => session.performance))
        : 0;

    const solvingRate =
      totalProblems > 0
        ? Math.round((solvedProblems / totalProblems) * 100)
        : 0;

    const averageRatingRaw =
      totalSessions > 0
        ? trainings.reduce(
            (acc, session) =>
              acc +
              averageEffectiveProblemRatingForSession(
                session.customRatings,
                session.problems,
              ),
            0,
          ) / totalSessions
        : 0;
    const averageRating = Number.isFinite(averageRatingRaw)
      ? Math.round(averageRatingRaw)
      : 0;

    const recentTrend =
      totalSessions >= 2
        ? trainings[0].performance - trainings[1].performance
        : 0;

    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recentSessions = trainings.filter(
      (t) => t.startTime >= thirtyDaysAgo,
    ).length;

    return {
      user: {
        username: user.username,
        codeforcesHandle: user.codeforcesHandle,
        rating: user.rating,
        rank: user.rank,
        maxRating: user.maxRating,
        maxRank: user.maxRank,
        avatar: user.avatar,
        glyphAvatar: user.glyphAvatar || '',
      },
      stats: {
        totalSessions,
        totalProblems,
        solvedProblems,
        upsolvedCount,
        upsolvedSolvedCount,
        averagePerformance,
        bestPerformance,
        worstPerformance,
        solvingRate,
        averageRating,
        recentTrend,
        recentSessions,
      },
      trainings: trainings.slice(0, 10).map((t) => ({
        id: String(t._id),
        startTime: t.startTime,
        endTime: t.endTime,
        performance: t.performance,
        problemsCount: t.problems.length,
        solvedCount: t.problems.filter(
          (p: TrainingProblemStored) =>
            p.isSolved || (p.solvedTime !== null && p.solvedTime !== undefined),
        ).length,
      })),
    };
  }

  async listLogs(limit?: number, offset?: number, filters?: AuditLogFilters) {
    return await this.auditLogs.listLogs(limit, offset, filters);
  }

  async syncUserRating(admin: UserDocument, userId: string) {
    if (!Types.ObjectId.isValid(userId)) {
      throw new NotFoundException('Invalid user ID');
    }
    const uid = new Types.ObjectId(userId);
    const user = await this.userModel.findById(uid);
    if (!user) throw new NotFoundException('User not found');

    if (!user.codeforcesHandle) {
      throw new BadRequestException(
        'This account has no Codeforces handle to sync from.',
      );
    }
    const results = await fetchCodeforcesUserInfo(user.codeforcesHandle);
    if (!results || results.length === 0) {
      throw new BadRequestException('Invalid Codeforces handle');
    }
    const cfUser = results[0];

    const currentRating = Number(cfUser.rating ?? 0);
    const currentRank = cfUser.rank ?? getRankFromRating(currentRating);
    const maxRating = Number(cfUser.maxRating ?? 0);
    const maxRank = cfUser.maxRank ?? getRankFromRating(maxRating);

    const updatedUser = await this.userModel
      .findByIdAndUpdate(
        uid,
        {
          rating: currentRating,
          rank: currentRank,
          maxRating,
          maxRank,
          organization: cfUser.organization,
          lastSyncTime: Date.now(),
          avatar: cfUser.avatar ?? user.avatar,
        },
        { returnDocument: 'after' },
      )
      .select(LIST_FIELDS);

    await this.auditLogs.logAction(
      'SYNC_RATING',
      'User',
      admin._id,
      nameOf(admin),
      {
        userId,
        handle: user.codeforcesHandle,
        rating: currentRating,
        previousRating: user.rating,
      },
      userId,
    );

    return {
      message: 'Rating synced successfully',
      user: updatedUser,
    };
  }

  async syncBatchUserRatings(admin: UserDocument, userIds: string[]) {
    if (!userIds?.length) {
      throw new BadRequestException('No user IDs provided');
    }

    // Fetch all users from DB
    const validIds = userIds.filter((id) => Types.ObjectId.isValid(id));
    // An account that trains with AtCoder alone has nothing to sync here.
    const users = await this.userModel.find({
      _id: { $in: validIds },
      codeforcesHandle: { $type: 'string' },
    });
    if (!users.length) throw new NotFoundException('No valid users found');

    // One call for every handle. Codeforces refuses the whole call when one
    // handle is gone (renamed or deleted), naming it: drop it and ask again.
    let handles = users.map((u) => u.codeforcesHandle);
    let results: any[] = [];
    for (let tries = 0; handles.length && tries < 20; tries++) {
      try {
        results = await fetchCodeforcesUserInfo(handles.join(';'));
        break;
      } catch (error) {
        const cause = (error as Error).cause;
        const gone =
          typeof cause === 'string'
            ? /handle (\S+) not found/i.exec(cause)?.[1]
            : undefined;
        const left = handles.filter(
          (h) => h.toLowerCase() !== gone?.toLowerCase(),
        );
        // nothing new to drop: asking again would get the same answer
        if (!gone || left.length === handles.length) throw error;
        handles = left;
        // Codeforces allows about one call every two seconds
        await new Promise((resolve) => setTimeout(resolve, 2100));
      }
    }
    if (handles.length && !results.length)
      throw new BadRequestException('Codeforces API returned no users');

    // Map CF results by handle (lowercase) for easy lookup
    const cfMap = new Map<string, any>();
    for (const cfUser of results) {
      cfMap.set((cfUser.handle as string).toLowerCase(), cfUser);
    }

    const adminHandle = nameOf(admin);

    let synced = 0;
    let failed = 0;
    const now = Date.now();
    const bulkOps: AnyBulkWriteOperation<UserDocument>[] = [];
    const auditEntries: Array<{
      action: string;
      entity: string;
      performedBy: string;
      performedByHandle: string;
      details: Record<string, any>;
      entityId: string;
    }> = [];

    for (const user of users) {
      const cfUser = cfMap.get(user.codeforcesHandle.toLowerCase());
      if (!cfUser) {
        failed++;
        continue;
      }

      const currentRating: number = Number(cfUser.rating) || 0;
      const currentRank = cfUser.rank ?? getRankFromRating(currentRating);
      const maxRating: number = Number(cfUser.maxRating) || 0;
      const maxRank = cfUser.maxRank ?? getRankFromRating(maxRating);

      bulkOps.push({
        updateOne: {
          filter: { _id: user._id },
          update: {
            $set: {
              rating: currentRating,
              rank: currentRank,
              maxRating,
              maxRank,
              organization: cfUser.organization,
              lastSyncTime: now,
              avatar: cfUser.avatar ?? user.avatar,
            },
          },
        },
      });

      auditEntries.push({
        action: 'SYNC_RATING',
        entity: 'User',
        performedBy: String(admin._id),
        performedByHandle: adminHandle,
        details: {
          userId: String(user._id),
          handle: user.codeforcesHandle,
          rating: currentRating,
          previousRating: user.rating,
        },
        entityId: String(user._id),
      });

      synced++;
    }

    // One round-trip for all updates, one for all audit logs (was N+N writes).
    if (bulkOps.length) await this.userModel.bulkWrite(bulkOps);
    await this.auditLogs.logActions(auditEntries);

    return { message: `Synced ${synced} user(s)`, synced, failed };
  }

  /**
   * Locks an account out (signs it out everywhere) or lets it back in. An
   * admin is never locked: the role comes off first, as for deleting.
   */
  async setLocked(admin: UserDocument, targetUserId: string, locked: boolean) {
    if (!Types.ObjectId.isValid(targetUserId))
      throw new NotFoundException('User not found');
    if (admin._id.equals(targetUserId))
      throw new ForbiddenException('You cannot lock your own account.');
    const target = await this.userModel.findById(targetUserId);
    if (!target) throw new NotFoundException('User not found');
    if (locked && target.role === 'admin')
      throw new ForbiddenException(
        'Remove the admin role from this account before locking it.',
      );

    await this.auth.setAccountLocked(targetUserId, locked);
    this.presence.kick(targetUserId);
    await this.auditLogs.logAction(
      locked ? 'LOCK_USER' : 'UNLOCK_USER',
      'User',
      admin._id,
      nameOf(admin),
      {
        targetUserId,
        targetUsername: target.username,
        targetHandle: target.codeforcesHandle,
      },
      targetUserId,
    );
    return { message: locked ? 'User locked' : 'User unlocked', locked };
  }

  /** Signs an account out of every device without locking it. */
  async signOut(admin: UserDocument, targetUserId: string) {
    if (!Types.ObjectId.isValid(targetUserId))
      throw new NotFoundException('User not found');
    const target = await this.userModel.findById(targetUserId);
    if (!target) throw new NotFoundException('User not found');
    await this.auth.signOutEverywhere(targetUserId);
    this.presence.kick(targetUserId);
    await this.auditLogs.logAction(
      'SIGN_OUT_USER',
      'User',
      admin._id,
      nameOf(admin),
      {
        targetUserId,
        targetUsername: target.username,
        targetHandle: target.codeforcesHandle,
      },
      targetUserId,
    );
    return { message: 'Signed out everywhere' };
  }

  /**
   * Deletes an account and everything that belongs to it, in one
   * transaction: all of it goes, or none of it. It cannot be undone.
   * An admin is never deleted: the role has to be taken away first, which
   * also means nobody can delete themselves.
   */
  async deleteUser(admin: UserDocument, targetUserId: string) {
    if (!Types.ObjectId.isValid(targetUserId))
      throw new NotFoundException('User not found');
    const id = new Types.ObjectId(targetUserId);
    if (admin._id.equals(id))
      throw new ForbiddenException('You cannot delete your own account.');
    const target = await this.userModel.findById(id);
    if (!target) throw new NotFoundException('User not found');
    if (target.role === 'admin') {
      throw new ForbiddenException(
        'Remove the admin role from this account before deleting it.',
      );
    }

    await this.transactions.run(async () => {
      for (const [model, owned] of OWNED_BY_USER)
        await this.connection.model(model).deleteMany(owned(id));
      // Checked again inside the transaction: made an admin a moment ago
      // means not deleted.
      const { deletedCount } = await this.userModel.deleteOne({
        _id: id,
        role: { $ne: 'admin' },
      });
      if (!deletedCount)
        throw new ForbiddenException('That account can no longer be deleted.');
    });
    this.statsCache.clear();

    this.presence.kick(targetUserId);
    await this.auditLogs.logAction(
      'DELETE_USER',
      'User',
      admin._id,
      nameOf(admin),
      {
        targetUserId,
        targetUsername: target.username,
        targetHandle: target.codeforcesHandle,
      },
      targetUserId,
    );
    return { message: 'User deleted' };
  }
}
