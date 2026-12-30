"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RefreshCw, X } from "lucide-react";
import { EmptyState } from "@/components/ui/kit";
import { Panels, SoloLead } from "@/components/features/solve/Solo";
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
    loading: () => <Panels />,
  },
);

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const noop = () => {};

const leave = (
  <Link href="/dashboard" className="u-btn u-btn--sm">
    <X aria-hidden="true" />
    Leave
  </Link>
);
const toToday = (
  <Link href="/daily" className="u-btn u-btn--primary u-btn--sm">
    Go to today
  </Link>
);

/** Nothing to solve: why, and the way out, since this page has no site bar. */
function Nothing({
  title,
  children,
  action,
}: {
  title: string;
  children: string;
  action?: ReactNode;
}) {
  return (
    <main id="main-content" className="sw-solo grid place-items-center">
      <EmptyState
        title={title}
        action={
          <span className="flex flex-wrap justify-center gap-2">
            {action}
            {leave}
          </span>
        }
      >
        {children}
      </EmptyState>
    </main>
  );
}

/**
 * A check made without being asked (on arriving, on coming back to the tab)
 * is not sent more often than this: each one reads the judges, and the
 * member's own "Check my result" must never find the allowance used up.
 */
const CHECK_GAP_MS = 120_000;

/**
 * /daily: the two problems of a day in the solve workspace, with nothing else
 * on screen, as one problem of the catalogue is. Solving either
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
      <main
        id="main-content"
        className="sw-solo"
        role="status"
        aria-label="Loading the daily problems"
      >
        <Panels />
      </main>
    );
  if (error || !daily)
    return (
      <Nothing title="The daily problems did not load.">
        Check your connection and open the page again.
      </Nothing>
    );
  if (daily.problems.length === 0)
    return isToday ? (
      <Nothing title="Today’s problems could not be reached.">
        The judges did not answer. Open the page again in a minute.
      </Nothing>
    ) : (
      <Nothing title="No problems were drawn on this day." action={toToday}>
        Nobody opened the daily problems that day.
      </Nothing>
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
    <main id="main-content" className="sw-solo">
      <Workspace
        title="Daily"
        lead={
          <SoloLead
            eyebrow={
              kept ? "Day kept" : isToday ? "Daily problems" : "Practice only"
            }
            title={date}
          />
        }
        afterSubmit={
          open
            ? "Come back here and press “Check my result” to see your result."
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
            <p className="t-sm t-muted">
              Connect a Codeforces or AtCoder handle in{" "}
              <Link href="/settings" className="t-link">
                Settings
              </Link>{" "}
              to keep a streak.
            </p>
          ) : waiting && open ? (
            <p className="t-sm t-muted">
              Still looking for your accept: this page checks again every two
              minutes. An AtCoder accept can take several hours to reach us, and
              it counts for the day it was accepted.
            </p>
          ) : undefined
        }
        session={
          <>
            {isToday ? (
              <span className="t-sm t-muted mr-2 whitespace-nowrap">
                {daily.done && "Next pair in "}
                <b className="t-num text-ink">
                  {timeLeft(daily.resetsAt - now)}
                </b>
                {!daily.done && " left"}
              </span>
            ) : (
              toToday
            )}
            {open && (
              <button
                type="button"
                className="u-btn u-btn--sm"
                disabled={checking}
                onClick={() => void run(true)}
              >
                <RefreshCw
                  className={cn(checking && "animate-spin")}
                  aria-hidden="true"
                />
                {checking ? "Checking…" : "Check my result"}
              </button>
            )}
            {leave}
          </>
        }
      />
    </main>
  );
}
