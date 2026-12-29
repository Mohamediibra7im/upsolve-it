import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AdminService } from '../admin/admin.service';
import { profileFields } from '../auth/auth.service';
import { User, type UserDocument } from '../auth/schemas/user.schema';
import { isValidCodeforcesHandleFormat } from '../friends/utils/codeforces-handle';
import { escapeRegex } from '../friends/utils/escape-regex';
import { UserStatsService } from '../user-stats/user-stats.service';

/** How long the numbers built from a member's history are kept. */
const NUMBERS_TTL_MS = 60_000;
/** Members kept in memory; the one built longest ago makes room for a new one. */
const MAX_KEPT = 500;

@Injectable()
export class PublicProfileService {
  private readonly kept = new Map<
    string,
    {
      at: number;
      numbers: ReturnType<PublicProfileService['readNumbers']>;
    }
  >();

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly admin: AdminService,
    private readonly userStats: UserStatsService,
  ) {}

  async setEnabled(userId: string, publicProfile: boolean) {
    await this.userModel.updateOne(
      { _id: userId },
      { $set: { publicProfile } },
    );
    return { publicProfile };
  }

  /**
   * The whole public surface of a user. Every field is listed by hand: nothing
   * else on the user or their history may be added without a privacy decision.
   * A malformed, unknown or opted-out handle takes the same path to the same 404.
   */
  async getByHandle(handle: string, judge = 'codeforces') {
    // Codeforces' rule is the wider of the two: every AtCoder handle fits it.
    const name = isValidCodeforcesHandleFormat(handle)
      ? new RegExp(`^${escapeRegex(handle)}$`, 'i')
      : null;
    // an unverified account could carry someone else's handle
    const owner =
      name && judge === 'codeforces'
        ? { codeforcesHandle: name, isVerified: true }
        : name && judge === 'atcoder'
          ? { 'links.atcoder': name, atcoderVerified: true }
          : null;
    const user =
      owner &&
      (await this.userModel
        .findOne({ ...owner, publicProfile: true })
        .select(
          'codeforcesHandle isVerified avatar rating maxRating rank organization displayName bio links glyphAvatar',
        )
        .lean());
    if (!user) throw new NotFoundException('Profile not found');

    const { stats, activity } = await this.numbersOf(String(user._id));
    // What came from Codeforces is shown only once the handle there is proven.
    const cf = user.isVerified ? user : null;

    return {
      judge: cf ? 'codeforces' : 'atcoder',
      handle: cf ? cf.codeforcesHandle : user.links?.atcoder,
      avatar: cf?.avatar ?? '',
      // typed by the user to be seen: name, bio, links and chosen avatar
      ...profileFields(user),
      rating: cf?.rating ?? 0,
      maxRating: cf?.maxRating ?? 0,
      rank: cf?.rank ?? 'Unrated',
      organization: cf?.organization || null,
      joined: user._id.getTimestamp().toISOString().slice(0, 7),
      stats: {
        sessions: stats.totalSessions,
        solved: stats.solvedProblems,
        upsolved: stats.upsolvedSolvedCount,
        // the upsolve queue as two counts; the problems themselves stay private
        upsolveTotal: stats.upsolvedCount,
        waiting: stats.upsolvedCount - stats.upsolvedSolvedCount,
        currentStreak: activity.currentStreak,
        longestStreak: activity.longestStreak,
      },
      activity: activity.activity,
    };
  }

  /** The member's whole history, read into counts and a calendar. */
  private async readNumbers(userId: string) {
    const [{ stats }, activity] = await Promise.all([
      this.admin.userStats(userId),
      this.userStats.getPublicActivity(userId),
    ]);
    return { stats, activity };
  }

  /**
   * The same, read at most once a minute per member. Only these numbers are
   * kept: whether the profile is public is asked of the database every time.
   * Kept by account, so every spelling of a handle shares one entry.
   */
  private numbersOf(userId: string, now = Date.now()) {
    const known = this.kept.get(userId);
    if (known && now - known.at < NUMBERS_TTL_MS) return known.numbers;
    const numbers = this.readNumbers(userId);
    this.kept.delete(userId);
    this.kept.set(userId, { at: now, numbers });
    if (this.kept.size > MAX_KEPT)
      this.kept.delete(this.kept.keys().next().value!);
    // a failed read is not an answer worth keeping
    numbers.catch(() => {
      if (this.kept.get(userId)?.numbers === numbers) this.kept.delete(userId);
    });
    return numbers;
  }
}
