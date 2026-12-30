import type { Judge, TrainingProblem } from "./TrainingProblem";

export type { Judge };

/** A problem of the upsolve queue, as GET /api/upsolve returns it. */
export type UpsolveProblem = TrainingProblem & {
  /** When it joined the queue. */
  createdAt?: string;
  note?: string;
  /** Tried and failed, the next untried problem of a contest, or pasted as a link. */
  source?: "failed" | "unattempted" | "manual";
  /** Where it was met. Missing on a pasted link, and on older records. */
  origin?: "session" | "contest";
  /** When a solved problem comes back to be solved again; null for never. */
  resolveDueAt?: string | null;
  /** 1 for the 7-day re-solve, 2 for the 30-day one. */
  resolveStage?: number;
};

export const judgeOf = (p: { judge?: Judge }): Judge => p.judge ?? "codeforces";

/** What the API needs to find one problem. */
export const problemRef = (
  p: Pick<UpsolveProblem, "judge" | "contestId" | "index">,
) => ({
  judge: judgeOf(p),
  contestId: p.contestId,
  index: p.index,
});

/** One string per problem, unique across judges. */
export const problemId = (
  p: Pick<UpsolveProblem, "judge" | "contestId" | "index">,
) => `${judgeOf(p)}:${p.contestId}:${p.index}`;

/** "1996D" on Codeforces, "ABC300 E" on AtCoder. */
export const shortId = (
  p: Pick<UpsolveProblem, "judge" | "contestId" | "index">,
) =>
  judgeOf(p) === "atcoder"
    ? `${String(p.contestId).toUpperCase()} ${p.index}`
    : `${p.contestId}${p.index}`;

/** A solved problem whose re-solve date has passed. */
export const isResolveDue = (p: UpsolveProblem, now = Date.now()) =>
  !!p.solvedTime && !!p.resolveDueAt && Date.parse(p.resolveDueAt) <= now;
