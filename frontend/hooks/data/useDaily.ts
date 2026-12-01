import { useCallback, useEffect, useRef } from "react";
import useSWR, { mutate as mutateGlobal } from "swr";
import useUser from "@/hooks/auth/useUser";
import { untilRefresh } from "@/components/features/daily/calendar";
import { apiFetcher, swrFetcher } from "@/lib/apiClient";
import type { Judge } from "@/types/TrainingProblem";

export type DailyProblem = {
  judge: Judge;
  contestId: number | string;
  index: string;
  name: string;
  /** On the Codeforces scale; an estimate for AtCoder. */
  rating: number;
  tags: string[];
  url: string;
};

/** What GET /api/daily answers. Days are UTC days, "YYYY-MM-DD". */
export type Daily = {
  today: string;
  /** The day `problems` belong to: today, or the earlier day asked for. */
  day: string;
  /** One per judge, Codeforces first. Empty when none could be drawn yet. */
  problems: DailyProblem[];
  /** Which of that day's problems kept the day, if one did. */
  solvedJudge: Judge | null;
  /** The earliest day that has problems; null before the first one. */
  firstDay: string | null;
  solvedDays: string[];
  done: boolean;
  current: number;
  best: number;
  /** When the next day starts, in milliseconds. */
  resetsAt: number;
};

const isDaily = (key: unknown) =>
  typeof key === "string" && key.startsWith("/api/daily");

/** The flame asks the judges by itself no more often than this, per browser. */
export const AUTO_CHECK_GAP_MS = 15 * 60_000;
// When this browser last asked, on any page or tab: one count for all of them.
const CHECKED_AT = "daily-checked-at";
const lastChecked = () => {
  try {
    return Number(localStorage.getItem(CHECKED_AT)) || 0;
  } catch {
    return 0;
  }
};

/**
 * The problems of the day and the member's daily streak. `check` asks the
 * judges whether one was solved and refreshes every reader of the streak.
 */
export default function useDaily(day?: string) {
  const { user } = useUser();
  const { data, error, isLoading, mutate } = useSWR<Daily>(
    user ? `/api/daily${day ? `?day=${day}` : ""}` : null,
    swrFetcher,
    { revalidateOnFocus: false, dedupingInterval: 60_000 },
  );
  // A tab left open over midnight: ask again when the day ends, so yesterday's
  // problems are never shown, or solved, as today's.
  const resetsAt = data?.resetsAt;
  useEffect(() => {
    if (!resetsAt) return;
    const timer = setTimeout(
      () => void mutate(),
      untilRefresh(resetsAt, Date.now()),
    );
    return () => clearTimeout(timer);
  }, [resetsAt, data, mutate]);

  const check = useCallback(async () => {
    try {
      // before the answer: two tabs must not both ask
      localStorage.setItem(CHECKED_AT, String(Date.now()));
    } catch {
      // no store: the server's own limit still holds
    }
    const next = await apiFetcher<
      Daily & {
        /** Judges that could not be read on this check. */
        unreached: Judge[];
      }
    >("/api/daily/check", {
      method: "POST",
    });
    await mutateGlobal(isDaily);
    return next;
  }, []);
  return { daily: data, error, isLoading, check };
}

/**
 * Looks for the accept from whatever page the member is on, while today is
 * not kept: an AtCoder accept reaches us long after it happens, and nobody
 * should have to sit on /daily to have it counted. Asks once on arriving and
 * then every fifteen minutes, only in a tab that is in view, and stays quiet
 * unless the day turns out to be kept.
 */
export function useDailyAutoCheck(onKept: (daily: Daily) => void) {
  const { user } = useUser();
  const { daily, check } = useDaily();
  const pending =
    !!daily &&
    !daily.done &&
    daily.problems.length > 0 &&
    !!(user?.codeforcesHandle || user?.links?.atcoder);
  const kept = useRef(onKept);
  useEffect(() => {
    kept.current = onKept;
  }, [onKept]);

  useEffect(() => {
    if (!pending) return;
    const look = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastChecked() < AUTO_CHECK_GAP_MS) return;
      check()
        .then((next) => {
          if (next?.done) kept.current(next);
        })
        .catch(() => {
          // the next look tries again
        });
    };
    look();
    // a cheap look every minute; the stored time decides whether to ask
    const again = setInterval(look, 60_000);
    return () => clearInterval(again);
  }, [pending, check]);
}
