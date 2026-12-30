import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, type UserDocument } from '../auth/schemas/user.schema';
import {
  Training,
  type TrainingDocument,
  type TrainingMode,
  type TrainingProblemStored,
} from './schemas/training.schema';
import { CreateTrainingDto } from './dto/create-training.dto';
import { expectedTimeSecondsFromRating } from './utils/expected-time';
import { computeSpeedStatus, type SpeedStatus } from './utils/speed-status';
import { buildInsightAndRecommendation } from './utils/insights';
import { computeSessionPerformance } from './utils/session-performance';
import { UserStatsService } from '../user-stats/user-stats.service';
import { UpsolveService } from '../upsolve/upsolve.service';
import {
  AtcoderService,
  type JudgeSubmission,
} from '../atcoder/atcoder.service';
import { topWeakTags, type TagAgg } from './utils/weakness';
import { isProblemMarkedSolved, toPlainProblem } from './utils/problem-solved';
import { ensureProblemIds, makeProblemId } from './utils/problem-ids';
import { TransactionsService } from '../../common/database/transactions.module';

/** When the session ends, and the break that moved it there. */
export type SessionClock = {
  endTime: number;
  breakUntil?: number | null;
  breakUsedMs: number;
};

@Injectable()
export class TrainingSessionsService {
  constructor(
    @InjectModel(Training.name)
    private readonly trainingModel: Model<TrainingDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly userStats: UserStatsService,
    private readonly upsolve: UpsolveService,
    private readonly transactions: TransactionsService,
    private readonly atcoder: AtcoderService,
  ) {}

  async createSession(userId: string, body: CreateTrainingDto) {
    const problems = ensureProblemIds(
      (body.problems as TrainingProblemStored[]) ?? [],
    ).map((p) => this.withExpectedDefaults(p));

    const doc = await this.trainingModel.create({
      user: new Types.ObjectId(userId),
      startTime: body.startTime,
      endTime: body.endTime,
      customRatings: body.customRatings,
      problems,
      performance: 0,
      trainingMode: body.trainingMode ?? 'ladder',
      level: body.level ?? '',
      durationMinutes: Number(body.durationMinutes ?? 120),
      status: 'active',
      solvedCount: 0,
      reviewGenerated: false,
      showRatings: body.showRatings !== false,
      tagsFilter: body.tags ?? body.tagsFilter ?? [],
      weaknessFallback: Boolean(body.weaknessFallback),
      roomCode: body.roomCode ?? null,
    });

    return doc;
  }

  /**
   * The session this person has running, wherever it was started, so any
   * device can pick it up. `have` is the session a device already holds:
   * its status tells that device whether it was finished or discarded
   * somewhere else.
   */
  async getActive(userId: string, have?: string) {
    const user = new Types.ObjectId(userId);
    const session = await this.trainingModel
      .findOne({ user, status: 'active', endTime: { $gt: Date.now() } })
      .sort({ startTime: -1 })
      .lean();
    const held =
      have && Types.ObjectId.isValid(have)
        ? await this.trainingModel
            .findOne({ _id: have, user })
            .select('status')
            .lean()
        : null;
    return { session, haveStatus: held?.status ?? null };
  }

  /** Discards a running session. Safe to call twice. */
  async abandonSession(userId: string, sessionId: string) {
    const session = await this.requireOwnedSession(userId, sessionId);
    if (session.status === 'active') {
      session.status = 'abandoned';
      await session.save();
    }
    return session;
  }

  private withExpectedDefaults(
    p: TrainingProblemStored,
  ): TrainingProblemStored {
    const rating = p.rating ?? 0;
    const expected = expectedTimeSecondsFromRating(rating);
    return {
      ...p,
      problemId: p.problemId || makeProblemId(p.contestId, p.index),
      expectedTimeSeconds: p.expectedTimeSeconds ?? expected,
      speedStatus: p.speedStatus ?? 'unsolved',
      attempts: p.attempts ?? 0,
      isSolved: p.isSolved ?? false,
      tags: p.tags ?? [],
    };
  }

  async markProblemStart(
    userId: string,
    sessionId: string,
    problemId: string,
    atMs?: number,
  ) {
    return this.transactions.run(async () => {
      const session = await this.requireOwnedSession(userId, sessionId);
      if (session.status !== 'active')
        throw new ConflictException('Session is not active');
      const now = atMs ?? Date.now();
      const idx = session.problems.findIndex((p) => p.problemId === problemId);
      if (idx < 0) throw new BadRequestException('Unknown problem');
      if (session.problems[idx].startedAt != null) {
        return session;
      }
      session.problems[idx].startedAt = now;
      session.markModified('problems');
      await session.save();
      return session;
    });
  }

  async syncSession(
    userId: string,
    sessionId: string,
    body: {
      problemUpdates?: Record<string, Partial<TrainingProblemStored>>;
      clock?: SessionClock;
    },
  ) {
    return this.transactions.run(async () => {
      const session = await this.requireOwnedSession(userId, sessionId);
      if (session.status !== 'active')
        throw new ConflictException('Session is not active');
      this.validateUpdates(body.problemUpdates);
      if (body.clock !== undefined) this.setClock(session, body.clock);
      const updates = body.problemUpdates ?? {};
      for (const p of session.problems) {
        const u = updates[p.problemId];
        if (!u) continue;
        Object.assign(p, this.mergeProblemSync(session, p, u));
      }
      session.markModified('problems');
      await session.save();
      return session;
    });
  }

  /** A break moved the end of the session: keep it for the other devices. */
  private setClock(session: TrainingDocument, clock: SessionClock) {
    const time = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0;
    if (
      !clock ||
      typeof clock !== 'object' ||
      !time(clock.endTime) ||
      clock.endTime < session.startTime ||
      !(clock.breakUntil == null || time(clock.breakUntil)) ||
      !time(clock.breakUsedMs)
    )
      throw new BadRequestException('Invalid session clock');
    session.endTime = clock.endTime;
    session.breakUntil = clock.breakUntil ?? null;
    session.breakUsedMs = clock.breakUsedMs;
  }

  private validateUpdates(
    updates?: Record<string, Partial<TrainingProblemStored>>,
  ) {
    if (updates === undefined) return;
    if (!updates || typeof updates !== 'object' || Array.isArray(updates))
      throw new BadRequestException('Invalid problem updates');
    const numeric = [
      'startedAt',
      'solvedAt',
      'solvedTime',
      'timeSpentSeconds',
      'attempts',
      'expectedTimeSeconds',
    ];
    for (const value of Object.values(updates)) {
      if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new BadRequestException('Invalid problem update');
      for (const [key, item] of Object.entries(value)) {
        if (key === 'isSolved') {
          if (typeof item !== 'boolean')
            throw new BadRequestException('isSolved must be boolean');
        } else if (key === 'speedStatus') {
          if (!['fast', 'normal', 'slow', 'unsolved'].includes(String(item)))
            throw new BadRequestException('Invalid speed status');
        } else if (
          !numeric.includes(key) ||
          (item !== null &&
            (typeof item !== 'number' ||
              !Number.isFinite(item) ||
              item < 0 ||
              (key === 'attempts' && !Number.isInteger(item))))
        ) {
          throw new BadRequestException('Invalid problem update field');
        }
      }
    }
  }

  private mergeProblemSync(
    session: TrainingDocument,
    current: TrainingProblemStored,
    incoming: Partial<TrainingProblemStored>,
  ): TrainingProblemStored {
    const start = current.startedAt ?? incoming.startedAt ?? session.startTime;
    const solvedAt =
      incoming.solvedAt ?? current.solvedAt ?? current.solvedTime;
    const isSolved = Boolean(
      incoming.isSolved ??
      current.isSolved ??
      (solvedAt != null && solvedAt > 0),
    );
    const attempts = incoming.attempts ?? current.attempts ?? 0;
    const expected =
      current.expectedTimeSeconds ??
      expectedTimeSecondsFromRating(current.rating ?? 0);
    let timeSpent: number | null =
      incoming.timeSpentSeconds ?? current.timeSpentSeconds ?? null;
    if (isSolved && solvedAt != null) {
      timeSpent = Math.max(0, Math.round((solvedAt - start) / 1000));
    }
    const speed = computeSpeedStatus(Boolean(isSolved), timeSpent, expected);
    return {
      ...(toPlainProblem(current) as TrainingProblemStored),
      startedAt: start,
      attempts,
      isSolved,
      solvedAt: solvedAt ?? undefined,
      solvedTime: solvedAt ?? current.solvedTime ?? null,
      timeSpentSeconds: timeSpent,
      expectedTimeSeconds: expected,
      speedStatus: speed,
    };
  }

  async endSession(
    userId: string,
    sessionId: string,
    body: {
      endTime?: number;
      problemUpdates?: Record<string, Partial<TrainingProblemStored>>;
    },
  ) {
    return this.transactions.run(async () => {
      const user = await this.userModel.findById(userId);
      if (!user) throw new NotFoundException('User not found');
      const userRating = user.rating ?? 1500;

      const session = await this.requireOwnedSession(userId, sessionId);
      if (session.status === 'completed') return session;
      if (session.status !== 'active')
        throw new ConflictException('Session is not active');
      this.validateUpdates(body.problemUpdates);
      const endTime = body.endTime ?? Date.now();
      if (!Number.isFinite(endTime) || endTime < session.startTime)
        throw new BadRequestException('Invalid end time');
      session.endTime = endTime;

      this.score(session, body.problemUpdates ?? {}, userRating);
      session.status = 'completed';
      session.reviewGenerated = true;
      await session.save();

      const unsolved = session.problems.filter(
        (p) => !isProblemMarkedSolved(p),
      );
      if (unsolved.length > 0) {
        await this.upsolve.insertMany(
          userId,
          unsolved.map((p) => ({
            judge: p.judge,
            contestId: p.contestId,
            index: p.index,
            name: p.name,
            rating: p.rating,
            tags: p.tags,
            url: p.url,
            solvedTime: null,
          })),
          'session',
        );
      }

      await this.userStats.recordTrainingCompleted(userId, endTime);
      return session;
    });
  }

  /**
   * Writes what is known about each problem into the session and works out its
   * numbers from the whole set: one more solve changes the performance, and in
   * the contest modes the time of the solve after it.
   */
  private score(
    session: TrainingDocument,
    updates: Record<string, Partial<TrainingProblemStored>>,
    userRating: number,
  ) {
    for (const p of session.problems) {
      const u = updates[p.problemId];
      let next = toPlainProblem(p) as TrainingProblemStored;
      if (u) {
        next = this.mergeProblemSync(session, p, u);
      }
      next = this.finalizeProblem(session, next);
      const insight = buildInsightAndRecommendation({
        isSolved: isProblemMarkedSolved(next),
        speedStatus: (next.speedStatus as SpeedStatus) ?? 'unsolved',
        problemRating: next.rating ?? 0,
        userRating,
        attempts: next.attempts ?? 0,
      });
      next.insightMessage = insight.insightMessage;
      next.recommendation = insight.recommendation;
      Object.assign(p, next);
    }

    session.solvedCount = session.problems.filter(isProblemMarkedSolved).length;
    // ponytail: 0-solve sessions get neutral performance (user's rating).
    // computeSessionPerformance penalizes unsolved problems and produces
    // ~600 for 0 solves, which drags down averages on abandoned sessions.
    if (session.solvedCount === 0) {
      session.performance = userRating;
    } else {
      session.performance = computeSessionPerformance(
        {
          startTime: session.startTime,
          endTime: session.endTime,
          customRatings: session.customRatings,
          problems: session.problems,
        },
        userRating,
      );
    }
    // ponytail: contest modes use incremental (delta) time, not CF cumulative.
    // Each problem's time = time since previous AC (or session start for first).
    if (['ladder', 'contest'].includes(session.trainingMode)) {
      let prev = session.startTime;
      const solved = session.problems
        .filter((p) => isProblemMarkedSolved(p) && p.solvedAt != null)
        .sort((a, b) => (a.solvedAt ?? 0) - (b.solvedAt ?? 0));
      for (const p of solved) {
        const incremental = Math.max(
          0,
          Math.round(((p.solvedAt ?? prev) - prev) / 1000),
        );
        p.timeSpentSeconds = incremental;
        p.speedStatus = computeSpeedStatus(
          true,
          incremental,
          p.expectedTimeSeconds ?? expectedTimeSecondsFromRating(p.rating ?? 0),
        );
        prev = p.solvedAt ?? prev;
      }
    }

    session.markModified('problems');
  }

  /**
   * Gives finished sessions the AtCoder accepts that reached us after they
   * ended. AtCoder Problems can take an hour to collect a submission, so the
   * last read of a session often misses the newest ones. Only accepts sent
   * while the session ran count. Resolves to how many sessions changed.
   */
  async recheckFinished(userId: string, atcoderHandle: string) {
    const waiting = await this.trainingModel
      .find({
        user: new Types.ObjectId(userId),
        status: 'completed',
        problems: {
          $elemMatch: { judge: 'atcoder', isSolved: { $ne: true } },
        },
      })
      .select('startTime endTime problems')
      .lean();
    if (!waiting.length) return 0;

    // before the transaction: a first read of a long history takes a while
    const byProblem = new Map<string, JudgeSubmission[]>();
    const since = Math.min(...waiting.map((s) => s.startTime));
    for (const s of await this.atcoder.submissionsOf(
      atcoderHandle,
      undefined,
      Math.floor(since / 1000),
    )) {
      const id = makeProblemId(s.problem.contestId, s.problem.index);
      const same = byProblem.get(id);
      if (same) same.push(s);
      else byProblem.set(id, [s]);
    }

    const late = waiting
      .map((session) => ({
        id: String(session._id),
        updates: this.lateSolves(session, byProblem),
      }))
      .filter(({ updates }) => Object.keys(updates).length > 0);
    if (!late.length) return 0;

    await this.transactions.run(async () => {
      const user = await this.userModel.findById(userId);
      for (const { id, updates } of late) {
        const session = await this.requireOwnedSession(userId, id);
        this.score(session, updates, user?.rating ?? 1500);
        await session.save();
        // the end of the session put them in the queue as unsolved
        await this.upsolve.bulkUpdateSolvedTime(
          userId,
          session.problems
            .filter((p) => updates[p.problemId])
            .map((p) => ({
              judge: p.judge,
              contestId: p.contestId,
              index: p.index,
              solvedTime: p.solvedAt,
            })),
        );
      }
    });
    return late.length;
  }

  /** The unsolved AtCoder problems of a session that were accepted while it ran. */
  private lateSolves(
    session: Pick<Training, 'startTime' | 'endTime' | 'problems'>,
    byProblem: Map<string, JudgeSubmission[]>,
  ) {
    const updates: Record<string, Partial<TrainingProblemStored>> = {};
    for (const p of session.problems) {
      if (p.judge !== 'atcoder' || isProblemMarkedSolved(p)) continue;
      const all = byProblem.get(makeProblemId(p.contestId, p.index)) ?? [];
      const sent = all.filter(
        ({ creationTimeSeconds: at }) =>
          at * 1000 >= session.startTime && at * 1000 <= session.endTime,
      );
      const accepted = sent.findIndex((s) => s.verdict === 'OK');
      if (accepted < 0) continue;
      updates[p.problemId] = {
        isSolved: true,
        solvedAt: sent[accepted].creationTimeSeconds * 1000,
        attempts: sent.slice(0, accepted).filter((s) => s.verdict !== 'TESTING')
          .length,
      };
    }
    return updates;
  }

  private finalizeProblem(
    session: TrainingDocument,
    p: TrainingProblemStored,
  ): TrainingProblemStored {
    const start = p.startedAt ?? session.startTime;
    const solvedAt =
      p.solvedAt ?? (p.solvedTime != null ? p.solvedTime : undefined);
    const isSolved = Boolean(p.isSolved || (solvedAt != null && solvedAt > 0));
    const expected =
      p.expectedTimeSeconds ?? expectedTimeSecondsFromRating(p.rating ?? 0);
    let timeSpent = p.timeSpentSeconds ?? null;
    if (isSolved && solvedAt != null) {
      timeSpent = Math.max(0, Math.round((solvedAt - start) / 1000));
    }
    const speed = computeSpeedStatus(isSolved, timeSpent, expected);
    return {
      ...p,
      isSolved,
      solvedAt: solvedAt ?? undefined,
      solvedTime: solvedAt ?? p.solvedTime ?? null,
      timeSpentSeconds: timeSpent,
      expectedTimeSeconds: expected,
      speedStatus: speed,
    };
  }

  async getReview(userId: string, sessionId: string) {
    const session = await this.requireOwnedSession(userId, sessionId);
    const user = await this.userModel.findById(userId);
    const userRating = user?.rating ?? 1500;

    const contestModes: TrainingMode[] = ['ladder', 'contest'];
    const problems = session.problems ?? [];
    const totalTime = contestModes.includes(session.trainingMode)
      ? Math.round((session.endTime - session.startTime) / 1000)
      : problems.reduce((acc, p) => acc + (p.timeSpentSeconds ?? 0), 0);
    // ponytail: contest modes use session duration as totalTime.
    // Sum of per-problem CF timestamps is meaningless (each is from session start).

    const problemReviews = problems.map((p) => {
      const solvedFlag = isProblemMarkedSolved(p);
      // Always derive copy from current facts; stale DB insights showed "too easy" while status was unsolved.
      const insight = buildInsightAndRecommendation({
        isSolved: solvedFlag,
        speedStatus: (p.speedStatus as SpeedStatus) ?? 'unsolved',
        problemRating: p.rating ?? 0,
        userRating,
        attempts: p.attempts ?? 0,
      });
      return {
        problemId: p.problemId || makeProblemId(p.contestId, p.index),
        name: p.name,
        judge: p.judge ?? 'codeforces',
        contestId: p.contestId,
        index: p.index,
        url: p.url,
        rating: p.rating,
        tags: p.tags ?? [],
        solved: solvedFlag,
        attempts: p.attempts ?? 0,
        timeSpentSeconds: p.timeSpentSeconds ?? 0,
        expectedTimeSeconds:
          p.expectedTimeSeconds ?? expectedTimeSecondsFromRating(p.rating ?? 0),
        speedStatus: p.speedStatus ?? 'unsolved',
        insightMessage: insight.insightMessage,
        recommendation: insight.recommendation,
      };
    });

    const solved = problemReviews.filter((r) => r.solved).length;
    const avgTime = solved > 0 ? Math.round(totalTime / solved) : 0;

    return {
      sessionId: String(session._id),
      summary: {
        totalProblems: problems.length,
        solvedProblems: solved,
        unsolvedProblems: problems.length - solved,
        totalTimeSpent: totalTime,
        averageTimePerProblem: avgTime,
        performanceScore: session.performance,
        trainingMode: session.trainingMode,
        durationMinutes: session.durationMinutes,
      },
      problems: problemReviews,
    };
  }

  async getWeaknesses(userId: string) {
    const user = await this.userModel.findById(userId);
    const userRating = user?.rating ?? 1500;
    const sessions = await this.trainingModel
      .find({
        user: new Types.ObjectId(userId),
        $or: [{ status: 'completed' }, { status: { $exists: false } }],
      })
      .select('problems')
      .lean();

    const byTag = new Map<string, TagAgg>();

    for (const s of sessions) {
      for (const p of s.problems ?? []) {
        const tags = p.tags ?? [];
        const solved = isProblemMarkedSolved(p);
        const slow = p.speedStatus === 'slow';
        for (const tag of tags) {
          if (!byTag.has(tag)) {
            byTag.set(tag, { unsolvedCount: 0, slowSolvedCount: 0 });
          }
          const a = byTag.get(tag)!;
          if (!solved) a.unsolvedCount++;
          else if (slow) a.slowSolvedCount++;
        }
      }
    }

    const topTags = topWeakTags(byTag, 3);
    const weakRatingRanges: { low: number; high: number; weight: number }[] =
      [];

    return {
      userRating,
      weakTags: topTags,
      weakRatingRanges,
      hasEnoughData: topTags.length >= 3,
    };
  }

  private async requireOwnedSession(
    userId: string,
    sessionId: string,
  ): Promise<TrainingDocument> {
    if (!Types.ObjectId.isValid(sessionId)) {
      throw new BadRequestException('Invalid session id');
    }
    const session = await this.trainingModel.findById(sessionId);
    if (!session || String(session.user) !== userId) {
      throw new NotFoundException('Session not found');
    }
    return session;
  }
}
