import { apiClient } from "@/lib/apiClient";
import type { Training } from "@/types/Training";
import type { TrainingProblem } from "@/types/TrainingProblem";

/** A running session as the server keeps it. */
export type ServerSession = Omit<
  Training,
  "_id" | "serverSessionId" | "customRatings" | "roomCode" | "breakUntil"
> & {
  _id: string;
  customRatings?: Training["customRatings"];
  problems: (Omit<TrainingProblem, "solvedTime"> & {
    solvedTime?: number | null;
  })[];
  roomCode?: string | null;
  breakUntil?: number | null;
};

/** GET /api/training-sessions/active */
export type ActiveSessionAnswer = {
  /** The session this person has running, on whatever device it began. */
  session: ServerSession | null;
  /** What became of the session this device holds; null if the server has none. */
  haveStatus: "active" | "completed" | "abandoned" | null;
};

export const getActiveSession = (have?: string) =>
  apiClient.get<ActiveSessionAnswer>(
    `/api/training-sessions/active${have ? `?have=${encodeURIComponent(have)}` : ""}`,
  );

// ponytail: the times are the starting device's clock, taken as they are. If
// devices with clocks minutes apart matter, send the server's time and shift
// by it, the way a room does.
export const fromServerSession = (s: ServerSession): Training => ({
  serverSessionId: s._id,
  startTime: s.startTime,
  endTime: s.endTime,
  customRatings: s.customRatings ?? { P1: 0, P2: 0, P3: 0, P4: 0 },
  problems: s.problems.map((p) => ({ ...p, solvedTime: p.solvedTime ?? null })),
  performance: 0,
  trainingMode: s.trainingMode,
  weaknessFallback: s.weaknessFallback,
  showRatings: s.showRatings,
  durationMinutes: s.durationMinutes,
  level: s.level ?? "",
  roomCode: s.roomCode ?? undefined,
  breakUntil: s.breakUntil ?? undefined,
  breakUsedMs: s.breakUsedMs || undefined,
});

/**
 * What this device should hold, given its own copy and the server's answer.
 * Returns `local` itself when nothing changes.
 */
export function reconcileSession(
  local: Training | null,
  { session, haveStatus }: ActiveSessionAnswer,
): Training | null {
  if (!local) return session ? fromServerSession(session) : null;
  // started while offline: the server never heard of it
  if (!local.serverSessionId) return local;
  if (session?._id === local.serverSessionId) {
    // a break taken here that the server never heard of stands
    if (local.breakUsedMs && !session.breakUsedMs) return local;
    // the same session: a break taken on another device moved its end
    const breakUntil = session.breakUntil ?? undefined;
    const breakUsedMs = session.breakUsedMs || undefined;
    return session.endTime === local.endTime &&
      breakUntil === local.breakUntil &&
      breakUsedMs === (local.breakUsedMs || undefined)
      ? local
      : { ...local, endTime: session.endTime, breakUntil, breakUsedMs };
  }
  // finished or discarded on another device
  if (haveStatus === "completed" || haveStatus === "abandoned")
    return session ? fromServerSession(session) : null;
  return local;
}
