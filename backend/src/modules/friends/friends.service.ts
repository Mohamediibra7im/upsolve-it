import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PresenceService } from '../presence/presence.service';
import { AdminService } from '../admin/admin.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  NAME_COLLATION,
  User,
  type UserDocument,
} from '../auth/schemas/user.schema';
import {
  Friendship,
  type FriendshipDocument,
} from './schemas/friendship.schema';
import {
  FriendRequest,
  type FriendRequestDocument,
} from './schemas/friend-request.schema';
import {
  UpsolvedProblem,
  type UpsolvedProblemDocument,
} from '../upsolve/schemas/upsolved-problem.schema';
import {
  UserStats,
  type UserStatsDocument,
} from '../trainings/schemas/user-stats.schema';
import { addUtcDays, toUtcDayKey } from '../trainings/utils/date-key';
import {
  isValidCodeforcesHandleFormat,
  normalizeCodeforcesHandleInput,
} from './utils/codeforces-handle';

function normalizePair(
  userIdA: string,
  userIdB: string,
): [Types.ObjectId, Types.ObjectId] {
  const a = String(userIdA);
  const b = String(userIdB);
  if (a === b) {
    throw new BadRequestException('Cannot add yourself as a friend');
  }
  return a < b
    ? [new Types.ObjectId(a), new Types.ObjectId(b)]
    : [new Types.ObjectId(b), new Types.ObjectId(a)];
}

/** What `nameOf` and `publicUserPick` read. */
const PERSON_FIELDS =
  'username codeforcesHandle isVerified avatar glyphAvatar rating rank';

/** What someone is called here: the Codeforces handle they have proven, or
 *  the username of an account that has none. */
const nameOf = (
  u?: {
    username?: string;
    codeforcesHandle?: string;
    isVerified?: boolean;
  } | null,
) =>
  (u?.isVerified && u.codeforcesHandle) ||
  u?.username ||
  u?.codeforcesHandle ||
  'unknown';

function publicUserPick(u: {
  _id: Types.ObjectId;
  username?: string;
  codeforcesHandle: string;
  isVerified?: boolean;
  avatar: string;
  glyphAvatar?: string;
  rating: number;
  rank: string;
}) {
  return {
    _id: String(u._id),
    name: nameOf(u),
    codeforcesHandle: u.codeforcesHandle,
    avatar: u.avatar,
    glyphAvatar: u.glyphAvatar || '',
    rating: u.rating,
    rank: u.rank,
  };
}

@Injectable()
export class FriendsService {
  constructor(
    private readonly admin: AdminService,
    private readonly presence: PresenceService,
    private readonly auditLogs: AuditLogsService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Friendship.name)
    private readonly friendshipModel: Model<FriendshipDocument>,
    @InjectModel(FriendRequest.name)
    private readonly friendRequestModel: Model<FriendRequestDocument>,
    @InjectModel(UpsolvedProblem.name)
    private readonly upsolveModel: Model<UpsolvedProblemDocument>,
    @InjectModel(UserStats.name)
    private readonly userStatsModel: Model<UserStatsDocument>,
  ) {}

  /**
   * How each of the given users stands with their upsolving: problems waiting,
   * when the oldest one was added, and the upsolve streak if it is still alive.
   * Numbers only: no problem, note or address leaves through here.
   */
  private async upsolveNumbers(userIds: string[], nowMs: number = Date.now()) {
    const ids = userIds.map((id) => new Types.ObjectId(id));
    const [waiting, stats] = await Promise.all([
      this.upsolveModel.aggregate<{
        _id: Types.ObjectId;
        waiting: number;
        oldestAt: Date;
      }>([
        { $match: { user: { $in: ids }, solvedTime: null } },
        {
          $group: {
            _id: '$user',
            waiting: { $sum: 1 },
            oldestAt: { $min: '$createdAt' },
          },
        },
      ]),
      this.userStatsModel
        .find({ user: { $in: ids } })
        .select('user upsolveStreak lastUpsolveActivityDate')
        .lean(),
    ]);
    const today = toUtcDayKey(nowMs);
    const yesterday = addUtcDays(today, -1);
    const waitingOf = new Map(waiting.map((w) => [String(w._id), w]));
    const statsOf = new Map(stats.map((s) => [String(s.user), s]));
    return new Map(
      userIds.map((id) => {
        const s = statsOf.get(id);
        // A streak counts only while its last day is today or yesterday.
        const alive =
          s?.lastUpsolveActivityDate === today ||
          s?.lastUpsolveActivityDate === yesterday;
        return [
          id,
          {
            waiting: waitingOf.get(id)?.waiting ?? 0,
            oldestAt: waitingOf.get(id)?.oldestAt ?? null,
            streak: alive ? (s?.upsolveStreak ?? 0) : 0,
          },
        ];
      }),
    );
  }

  /**
   * The account a typed name belongs to, in any case: a proven Codeforces
   * handle first, then an Upsolve username. Both only reach accounts that have
   * proven a judge handle, so a name nobody has proven looks like an unused one.
   */
  private async findByName(name: string) {
    return (
      (await this.userModel
        // several accounts may have typed a handle; one has proven it
        .findOne({ codeforcesHandle: name, isVerified: true })
        .collation(NAME_COLLATION)) ??
      (await this.userModel
        .findOne({
          // `$type` repeats the condition of the index, which needs it
          username: { $eq: name, $type: 'string' },
          $or: [{ isVerified: true }, { atcoderVerified: true }],
        })
        .collation(NAME_COLLATION))
    );
  }

  /** The caller's own name, for the audit log. */
  private async nameById(userId: string) {
    return nameOf(await this.userModel.findById(userId).select(PERSON_FIELDS));
  }

  async areFriends(userId: string, otherUserId: string): Promise<boolean> {
    if (String(userId) === String(otherUserId)) return false;
    const [lower, higher] = normalizePair(userId, otherUserId);
    const doc = await this.friendshipModel
      .findOne({
        userLower: lower,
        userHigher: higher,
      })
      .lean();
    return !!doc;
  }

  private async createFriendshipPair(userIdA: string, userIdB: string) {
    const [lower, higher] = normalizePair(userIdA, userIdB);
    await this.friendshipModel.create({
      userLower: lower,
      userHigher: higher,
    });
  }

  /** Send a friend request (or auto-accept if the other user already requested you). */
  async sendRequest(currentUserId: string, typed: string) {
    const name = normalizeCodeforcesHandleInput(typed);
    if (!name) {
      throw new BadRequestException(
        'Enter an Upsolve username or a Codeforces handle.',
      );
    }
    // usernames fit the same rule as Codeforces handles
    if (!isValidCodeforcesHandleFormat(name)) {
      throw new BadRequestException(
        'That is not a valid username or Codeforces handle.',
      );
    }

    const target = await this.findByName(name);
    if (!target) {
      throw new NotFoundException(
        'Nobody with that username or handle is registered on this app yet.',
      );
    }

    const targetId = String(target._id);
    const currentHandle = await this.nameById(currentUserId);

    if (targetId === String(currentUserId)) {
      throw new BadRequestException('Cannot add yourself as a friend');
    }

    if (await this.areFriends(currentUserId, targetId)) {
      return {
        message: 'Already friends',
        friend: publicUserPick(target),
      };
    }

    const curOid = new Types.ObjectId(currentUserId);
    const tgtOid = new Types.ObjectId(targetId);

    const outboundPending = await this.friendRequestModel.findOne({
      fromUser: curOid,
      toUser: tgtOid,
      status: 'pending',
    });

    if (outboundPending) {
      return {
        message: 'Friend request already sent',
        pending: true,
        to: publicUserPick(target),
      };
    }

    const inboundPending = await this.friendRequestModel.findOne({
      fromUser: tgtOid,
      toUser: curOid,
      status: 'pending',
    });

    if (inboundPending) {
      await this.friendRequestModel.deleteOne({ _id: inboundPending._id });
      await this.createFriendshipPair(currentUserId, targetId);

      await this.auditLogs.logAction(
        'FRIEND_REQUEST_ACCEPTED',
        'Friendship',
        currentUserId,
        currentHandle,
        {
          matchedReverseRequest: true,
          friendUserId: targetId,
          friendHandle: nameOf(target),
        },
        targetId,
      );

      return {
        message: 'You are now friends',
        matchedIncomingRequest: true,
        friend: publicUserPick(target),
      };
    }

    await this.friendRequestModel.create({
      fromUser: curOid,
      toUser: tgtOid,
      status: 'pending',
    });

    await this.auditLogs.logAction(
      'FRIEND_REQUEST_SENT',
      'FriendRequest',
      currentUserId,
      currentHandle,
      { toUserId: targetId, toHandle: nameOf(target) },
      targetId,
    );

    return {
      message: 'Friend request sent',
      pending: true,
      to: publicUserPick(target),
    };
  }

  async listRequests(currentUserId: string) {
    const uid = new Types.ObjectId(currentUserId);

    const [incomingDocs, outgoingDocs] = await Promise.all([
      this.friendRequestModel
        .find({ toUser: uid, status: 'pending' })
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      this.friendRequestModel
        .find({ fromUser: uid, status: 'pending' })
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
    ]);

    const fromIds = incomingDocs.map((d) => d.fromUser);
    const toIds = outgoingDocs.map((d) => d.toUser);
    const allIds = [...new Set([...fromIds, ...toIds].map((id) => String(id)))];
    const users =
      allIds.length === 0
        ? []
        : await this.userModel
            .find({
              _id: {
                $in: allIds.map((id) => new Types.ObjectId(id)),
              },
            })
            .select(PERSON_FIELDS)
            .lean();

    const byId = new Map(users.map((u) => [String(u._id), u]));

    const mapIncoming = incomingDocs.flatMap((d) => {
      const u = byId.get(String(d.fromUser));
      if (!u) return [];
      const createdAt = (d as { createdAt?: Date }).createdAt;
      return [
        {
          _id: String(d._id),
          createdAt,
          from: publicUserPick(u),
        },
      ];
    });

    const mapOutgoing = outgoingDocs.flatMap((d) => {
      const u = byId.get(String(d.toUser));
      if (!u) return [];
      const createdAt = (d as { createdAt?: Date }).createdAt;
      return [
        {
          _id: String(d._id),
          createdAt,
          to: publicUserPick(u),
        },
      ];
    });

    return {
      incoming: mapIncoming,
      outgoing: mapOutgoing,
    };
  }

  async acceptRequest(currentUserId: string, requestId: string) {
    const req = await this.friendRequestModel.findById(requestId);
    if (!req || req.status !== 'pending') {
      throw new NotFoundException('Request not found');
    }
    if (String(req.toUser) !== String(currentUserId)) {
      throw new ForbiddenException('You cannot accept this request');
    }

    const fromId = String(req.fromUser);
    const currentHandle = await this.nameById(currentUserId);
    const fromUser = await this.userModel.findById(fromId);
    if (!fromUser) throw new NotFoundException('User not found');

    await this.friendRequestModel.deleteOne({ _id: req._id });

    if (!(await this.areFriends(currentUserId, fromId))) {
      await this.createFriendshipPair(currentUserId, fromId);
    }

    await this.auditLogs.logAction(
      'FRIEND_REQUEST_ACCEPTED',
      'FriendRequest',
      currentUserId,
      currentHandle,
      { requestId, fromUserId: fromId, fromHandle: nameOf(fromUser) },
      new Types.ObjectId(fromId),
    );

    return {
      message: 'Friend request accepted',
      friend: publicUserPick(fromUser),
    };
  }

  async declineRequest(currentUserId: string, requestId: string) {
    const req = await this.friendRequestModel.findById(requestId);
    if (!req || req.status !== 'pending') {
      throw new NotFoundException('Request not found');
    }
    if (String(req.toUser) !== String(currentUserId)) {
      throw new ForbiddenException('You cannot decline this request');
    }

    const fromId = String(req.fromUser);
    const fromUser = await this.userModel.findById(fromId);
    const currentHandle = await this.nameById(currentUserId);

    await this.friendRequestModel.deleteOne({ _id: req._id });

    await this.auditLogs.logAction(
      'FRIEND_REQUEST_DECLINED',
      'FriendRequest',
      currentUserId,
      currentHandle,
      {
        requestId,
        fromUserId: fromId,
        fromHandle: nameOf(fromUser),
      },
      new Types.ObjectId(fromId),
    );

    return { message: 'Friend request declined' };
  }

  async cancelOutgoingRequest(currentUserId: string, requestId: string) {
    const req = await this.friendRequestModel.findById(requestId);
    if (!req || req.status !== 'pending') {
      throw new NotFoundException('Request not found');
    }
    if (String(req.fromUser) !== String(currentUserId)) {
      throw new ForbiddenException('You cannot cancel this request');
    }

    const toId = String(req.toUser);
    const toUser = await this.userModel.findById(toId);
    const currentHandle = await this.nameById(currentUserId);

    await this.friendRequestModel.deleteOne({ _id: req._id });

    await this.auditLogs.logAction(
      'FRIEND_REQUEST_CANCELLED',
      'FriendRequest',
      currentUserId,
      currentHandle,
      {
        requestId,
        toUserId: toId,
        toHandle: nameOf(toUser),
      },
      new Types.ObjectId(toId),
    );

    return { message: 'Friend request cancelled' };
  }

  async listFriends(currentUserId: string) {
    const uid = new Types.ObjectId(currentUserId);
    const rows = await this.friendshipModel
      .find({
        $or: [{ userLower: uid }, { userHigher: uid }],
      })
      .limit(500)
      .lean();

    const otherIds = rows.map((r) => {
      const lo = String(r.userLower);
      const hi = String(r.userHigher);
      const cur = String(currentUserId);
      return lo === cur ? hi : lo;
    });

    const numbers = await this.upsolveNumbers([
      String(currentUserId),
      ...otherIds,
    ]);
    const me = numbers.get(String(currentUserId));
    if (otherIds.length === 0) {
      return { friends: [] as Array<Record<string, unknown>>, me };
    }

    const users = await this.userModel
      .find({ _id: { $in: otherIds.map((id) => new Types.ObjectId(id)) } })
      .select(`${PERSON_FIELDS} lastSeenAt`)
      .lean();

    const friends = users.map((u) => ({
      ...publicUserPick(u),
      online: this.presence.isOnline(String(u._id)),
      lastSeenAt: u.lastSeenAt ?? null,
      upsolve: numbers.get(String(u._id)),
    }));

    return { friends, me };
  }

  async removeFriend(currentUserId: string, friendUserId: string) {
    if (String(currentUserId) === String(friendUserId)) {
      throw new BadRequestException('Invalid friend');
    }

    const friendUser = await this.userModel
      .findById(friendUserId)
      .select(PERSON_FIELDS)
      .lean();
    const currentHandle = await this.nameById(currentUserId);

    const [lower, higher] = normalizePair(currentUserId, friendUserId);

    const result = await this.friendshipModel.deleteOne({
      userLower: lower,
      userHigher: higher,
    });

    if (result.deletedCount === 0) {
      throw new NotFoundException('Friendship not found');
    }

    await this.auditLogs.logAction(
      'FRIEND_REMOVED',
      'Friendship',
      currentUserId,
      currentHandle,
      {
        friendUserId,
        friendHandle: nameOf(friendUser),
      },
      new Types.ObjectId(friendUserId),
    );

    return { message: 'Friend removed' };
  }

  /** Problems still waiting on both the viewer's list and a friend's. */
  async sharedUpsolves(viewerUserId: string, friendUserId: string) {
    if (
      !Types.ObjectId.isValid(friendUserId) ||
      !(await this.areFriends(viewerUserId, friendUserId))
    ) {
      throw new ForbiddenException(
        'You can only see shared problems with friends',
      );
    }
    const waitingOf = (userId: string) =>
      this.upsolveModel
        .find({ user: userId, solvedTime: null })
        // listed by hand: a note must never be part of this
        .select('judge contestId index name rating tags url -_id')
        .sort({ createdAt: 1 })
        .limit(500)
        .lean();
    const [mine, theirs] = await Promise.all([
      waitingOf(viewerUserId),
      waitingOf(friendUserId),
    ]);
    const key = (p: { judge?: string; contestId: unknown; index: string }) =>
      `${p.judge ?? 'codeforces'}:${String(p.contestId)}:${p.index}`;
    const theirKeys = new Set(theirs.map(key));
    return { problems: mine.filter((p) => theirKeys.has(key(p))) };
  }

  async getFriendStats(viewerUserId: string, friendUserId: string) {
    const ok = await this.areFriends(viewerUserId, friendUserId);
    if (!ok) {
      throw new ForbiddenException('You can only view stats for friends');
    }
    return await this.admin.userStats(friendUserId);
  }
}
