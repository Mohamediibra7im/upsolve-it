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
import { AtcoderClaim } from '../atcoder/atcoder-claim.schema';
import { DailySolve } from '../daily/daily.schema';
import { Feedback } from '../feedback/feedback.schema';
import { Room } from '../rooms/schemas/room.schema';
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
    [DailySolve.name, (id) => ({ user: id })],
    [AtcoderClaim.name, (id) => ({ user: id })],
    [Feedback.name, (id) => ({ user: id })],
  ];

/** What the audit trail calls the admin who acted. */
export const nameOf = (u: UserDocument) =>
  u.username || u.codeforcesHandle || String(u._id);

const LIST_FIELDS =
  'username displayName email emailVerified codeforcesHandle links.atcoder role rating rank avatar glyphAvatar createdAt isVerified atcoderVerified locked lastSeenAt';
/** The most accounts one list answers with; the page says so when there are more. */
const MAX_LISTED = 5000;

@Injectable()
export class AdminService {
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

  /** Every account with when it was last around, newest first. */
  async listUsers() {
    // ponytail: everyone at once, and last login and last session in two
    // grouped queries; fine for a few thousand users, page them past the cap
    const [rows, total, lastLogin, lastSession] = await Promise.all([
      this.userModel
        .find({})
        .select(LIST_FIELDS)
        .sort({ createdAt: -1 })
        .limit(MAX_LISTED)
        .lean(),
      this.userModel.estimatedDocumentCount(),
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
    return { users, total };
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
    const target = await this.userModel
      .findById(userId)
      .select('role username codeforcesHandle');
    if (!target) throw new NotFoundException('User not found');
    const previousRole = target.role;

    const updatedUser = await this.userModel
      .findByIdAndUpdate(userId, { role }, { returnDocument: 'after' })
      .select(LIST_FIELDS);
    if (!updatedUser) throw new NotFoundException('User not found');
    // Two admins taking the role from each other at once would leave nobody.
    if (role === 'user' && !(await this.userModel.exists({ role: 'admin' }))) {
      await this.userModel.updateOne({ _id: userId }, { role: previousRole });
      throw new ForbiddenException('The site needs at least one admin.');
    }

    // a socket remembers the role it opened with; reopening re-reads it
    this.presence.kick(userId);
    if (previousRole !== role)
      await this.auditLogs.logAction(
        'UPDATE_ROLE',
        'User',
        admin._id,
        nameOf(admin),
        {
          targetUserId: userId,
          targetUsername: target.username,
          targetHandle: target.codeforcesHandle,
          newRole: role,
          previousRole,
        },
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

    /** Match ObjectId field exactly, same as TrainingsService.listTrainings */
    const trainings = await this.trainingModel
      .find({ user: uid })
      .sort({ startTime: -1 });
    const upsolvedProblems = await this.upsolveModel.find({ user: uid });

    const totalSessions = trainings.length;
    // a running session, or one that was given up, has no score yet: it says 0
    const scored = trainings.filter((t) => t.status === 'completed');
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

    const averagePerformance = scored.length
      ? Math.round(
          scored.reduce((acc, session) => acc + session.performance, 0) /
            scored.length,
        )
      : 0;

    const bestPerformance = Math.max(0, ...scored.map((t) => t.performance));

    const worstPerformance = scored.length
      ? Math.min(...scored.map((t) => t.performance))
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
      scored.length >= 2 ? scored[0].performance - scored[1].performance : 0;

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

  logKeepTime() {
    return this.auditLogs.keepTime();
  }

  async setLogKeepTime(admin: UserDocument, days: number) {
    const { days: before } = await this.auditLogs.keepTime();
    await this.auditLogs.setKeepTime(days);
    await this.auditLogs.logAction(
      'CHANGE_LOG_TIME',
      'AuditLog',
      admin._id,
      nameOf(admin),
      { from: before ? `${before} days` : 'not set', to: `${days} days` },
    );
    return { days };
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

  /**
   * Locks or unlocks many accounts in one request. Admins, the caller and
   * accounts that are already that way are left alone and counted as skipped.
   */
  async setLockedBatch(admin: UserDocument, ids: string[], locked: boolean) {
    const targets = await this.userModel
      .find({
        _id: { $in: [...new Set(ids)], $ne: admin._id },
        locked: locked ? { $ne: true } : true,
        ...(locked ? { role: { $ne: 'admin' } } : {}),
      })
      .select('_id')
      .lean();
    for (const { _id } of targets)
      await this.setLocked(admin, String(_id), locked);
    return {
      changed: targets.length,
      skipped: new Set(ids).size - targets.length,
    };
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

    await this.removeAccount(id);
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

  /**
   * A member deletes their own account. The username and the password are
   * both typed again: one shows they mean this account, the other that it is
   * them. An admin gives up the role first, as when another admin deletes them.
   */
  async deleteOwnAccount(
    user: UserDocument,
    username: string,
    password: string,
  ) {
    if (user.role === 'admin') {
      throw new ForbiddenException(
        'Remove the admin role from this account before deleting it.',
      );
    }
    if (username.trim().toLowerCase() !== nameOf(user).toLowerCase()) {
      throw new BadRequestException(
        'That is not the username of this account.',
      );
    }
    await this.auth.checkPassword(user, password);
    await this.removeAccount(user._id);
    await this.auditLogs.logAction(
      'DELETE_ACCOUNT',
      'User',
      user._id,
      nameOf(user),
      {},
      user._id,
    );
    return { message: 'Account deleted' };
  }

  /**
   * Deletes an account with everything in `OWNED_BY_USER`, in one transaction,
   * and ends its live connections. Never an admin's account.
   */
  private async removeAccount(id: Types.ObjectId) {
    await this.transactions.run(async () => {
      for (const [model, owned] of OWNED_BY_USER)
        await this.connection.model(model).deleteMany(owned(id));
      // In a running room they count as having left, so they hold no vote
      // back. Rooms are gone two days after they open, with what is left.
      await this.connection
        .model(Room.name)
        .updateMany(
          { members: { $elemMatch: { user: id, leftAt: null } } },
          { $set: { 'members.$.leftAt': Date.now() } },
        );
      // Checked again inside the transaction: made an admin a moment ago
      // means not deleted.
      const { deletedCount } = await this.userModel.deleteOne({
        _id: id,
        role: { $ne: 'admin' },
      });
      if (!deletedCount)
        throw new ForbiddenException('That account can no longer be deleted.');
    });
    this.presence.kick(String(id));
  }
}
