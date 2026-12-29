"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { EmptyState, PageHead } from "@/components/ui/kit";
import { useToast } from "@/components/providers/Toast";
import { timeLeft } from "@/components/features/daily/calendar";
import { notFoundYet } from "@/components/features/daily/notFound";
import { useUser } from "@/hooks/auth";
import useDaily from "@/hooks/data/useDaily";
import { cn } from "@/lib/utils";
import type { TrainingProblem } from "@/types/TrainingProblem";

// Only in the browser: the editor opens on the draft this device kept.
const Workspace = dynamic(
  () => import("@/components/features/solve/Workspace"),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        aria-label="Loading the workspace"
        className="h-[max(560px,calc(100dvh-172px))] animate-pulse rounded-lg bg-surface-sunk"
      />
    ),
  },
);

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const noop = () => {};
/**
 * A check made without being asked (on arriving, on coming back to the tab)
 * is not sent more often than this: each one reads the judges, and the
 * member's own "Check my submission" must never find the allowance used up.
 */
const CHECK_GAP_MS = 120_000;

/**
 * /daily: the two problems of a day in the solve workspace. Solving either
 * one on its judge, on that UTC day, keeps the daily streak. With ?day= an
 * earlier day's problems are shown, for practice only.
 */
export default function DailyClient() {
  const asked = useSearchParams().get("day") ?? "";
  const { daily, error, isLoading, check } = useDaily(
    /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : undefined,
  );
  const { user } = useUser();
  const { toast } = useToast();
  const [checking, setChecking] = useState(false);
  /** A check by hand found nothing: say that the page is still looking. */
  const [waiting, setWaiting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(tick);
  }, []);

  const connected = !!(user?.codeforcesHandle || user?.links?.atcoder);
  const isToday = !!daily && daily.day === daily.today;
  const open = isToday && !daily.done && connected && daily.problems.length > 0;

  const lastCheck = useRef(0);
  const run = useCallback(
    async (byHand: boolean) => {
      if (!byHand && Date.now() - lastCheck.current < CHECK_GAP_MS) return;
      lastCheck.current = Date.now();
      setChecking(true);
      try {
        const next = await check();
        if (next.done)
          toast({
            title: "Day kept.",
            description: `${days(next.current)} in a row.`,
            variant: "success",
          });
        else if (byHand) {
          setWaiting(true);
          toast({
            title: "No accepted submission found yet.",
            description: notFoundYet({
              connected: {
                codeforces: !!user?.codeforcesHandle,
                atcoder: !!user?.links?.atcoder,
              },
              unreached: next.unreached,
            }),
          });
        }
      } catch (err) {
        if (byHand)
          toast({
            title: "Could not check.",
            description: (err as Error).message,
            variant: "destructive",
          });
      } finally {
        setChecking(false);
      }
    },
    [check, toast, user],
  );
  // On arriving, on coming back from the judge's tab, and every two minutes
  // while the page is in view: look for the accept. An AtCoder accept reaches
  // us minutes after it happens, so the page has to ask again on its own.
  useEffect(() => {
    if (!open) return;
    void run(false);
    const onFocus = () => void run(false);
    window.addEventListener("focus", onFocus);
    const again = setInterval(() => {
      if (document.visibilityState === "visible") void run(false);
    }, CHECK_GAP_MS + 1000);
    return () => {
      window.removeEventListener("focus", onFocus);
      clearInterval(again);
    };
  }, [open, run]);

  if (isLoading || !user)
    return (
      <div
        role="status"
        aria-label="Loading the daily problems"
        className="h-[max(560px,calc(100dvh-172px))] animate-pulse rounded-lg bg-surface-sunk"
      />
    );
  if (error || !daily)
    return (
      <EmptyState title="The daily problems did not load.">
        Check your connection and open the page again.
      </EmptyState>
    );

  const date = new Date(`${daily.day}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const kept = daily.solvedDays.includes(daily.day);
  const problems: TrainingProblem[] = daily.problems.map((p) => ({
    ...p,
    problemsetName: "",
    type: "PROGRAMMING",
    points: 0,
    solvedTime: null,
  }));
  const solved = daily.problems.find((p) => p.judge === daily.solvedJudge);

  return (
    <>
      <PageHead
        eyebrow={isToday ? "Daily problems" : "An earlier day"}
        title={date}
        description={
          isToday
            ? "One problem from each judge, the same for everyone, with a rating drawn at random. Solve either one today to keep your streak."
            : kept
              ? "You kept this day. The problems stay open for practice."
              : "For practice only: solving an earlier day’s problem does not change your streak."
        }
      >
        {!isToday && (
          <Link href="/daily" className="u-btn u-btn--primary">
            Go to today
          </Link>
        )}
      </PageHead>

      {problems.length === 0 ? (
        <EmptyState
          title={
            isToday
              ? "Today’s problems could not be reached."
              : "No problems were drawn on this day."
          }
        >
          {isToday
            ? "The judges did not answer. Open the page again in a minute."
            : "Nobody opened the daily problems that day."}
        </EmptyState>
      ) : (
        <Workspace
          title="Daily"
          afterSubmit={
            open
              ? "Come back here and press “Check my submission” to see your result."
              : null
          }
          problems={problems}
          statuses={
            solved
              ? [
                  {
                    problemId: `${solved.contestId}_${solved.index}`,
                    status: "AC",
                  },
                ]
              : []
          }
          hideDetails={false}
          onProblemOpen={noop}
          notice={
            !connected && isToday ? (
              <>
                Connect a Codeforces or AtCoder handle in{" "}
                <Link href="/settings" className="t-link">
                  Settings
                </Link>{" "}
                to keep a streak.
              </>
            ) : waiting && open ? (
              <>
                Still looking for your accept: this page checks again every two
                minutes. An AtCoder accept reaches us later, sometimes after ten
                minutes or more, and it counts for the day it was accepted.
              </>
            ) : undefined
          }
          session={
            !isToday ? undefined : daily.done ? (
              <span className="t-sm text-solved">
                Done for today. Next pair in{" "}
                <b className="t-num">{timeLeft(daily.resetsAt - now)}</b>.
              </span>
            ) : (
              <>
                <span className="t-sm t-muted">
                  Day ends in{" "}
                  <b className="t-num text-ink">
                    {timeLeft(daily.resetsAt - now)}
                  </b>
                </span>
                {connected && (
                  <button
                    type="button"
                    className="u-btn u-btn--sm"
                    disabled={checking}
                    onClick={() => void run(true)}
                  >
                    <RefreshCw className={cn(checking && "animate-spin")} />
                    {checking ? "Checking…" : "Check my submission"}
                  </button>
                )}
              </>
            )
          }
        />
      )}
    </>
  );
}
