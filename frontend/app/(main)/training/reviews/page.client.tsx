"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, RotateCw } from "lucide-react";
import { SessionSlots } from "@/components/features/statistics";
import Loader from "@/components/shared/Loader";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHead } from "@/components/ui/kit";
import { useUser } from "@/hooks/auth";
import {
  useHistory,
  useLateResults,
  useUpsolvedProblems,
} from "@/hooks/data";
import { averageEffectiveProblemRatingForSession } from "@/services/training/effectiveProblemRating";
import {
  isTrainingProblemCountedSolved,
  trainingSessionHasSolve,
} from "@/services/training/problemCountedSolved";
import {
  formatTrainingModeLabel,
  normalizeTrainingMode,
} from "@/services/training/trainingModeLabel";
import type { Training } from "@/types/Training";
import type { TrainingProblem } from "@/types/TrainingProblem";
import "./reviews.css";

const FILTERS = ["All", "Needs upsolving", "Complete"] as const;
type Filter = (typeof FILTERS)[number];
const PAGE = 24;

type Row = {
  s: Training;
  id: string;
  mode: string;
  solved: number;
  total: number;
  open: boolean;
  avg: number;
  /** Performance, only for a session with a solve. */
  perf: number | null;
  delta: number | null;
  date: Date;
  label: string;
};

const monthKey = (d: Date) =>
  d.toLocaleDateString(undefined, { month: "long", year: "numeric" });

export default function TrainingReviewsPage() {
  const { user, isLoading: userLoading } = useUser();
  const { history, isLoading: historyLoading, error, refresh } = useHistory();
  const { upsolvedProblems } = useUpsolvedProblems();
  useLateResults();
  const [filter, setFilter] = useState<Filter>("All");
  const [shown, setShown] = useState(PAGE);

  if (userLoading || historyLoading || !user)
    return <Loader fullScreen={false} message="Loading your sessions…" />;

  const wasUpsolved = (p: TrainingProblem) =>
    !!upsolvedProblems.find(
      (u) => u.contestId === p.contestId && u.index === p.index,
    )?.solvedTime;

  // Oldest first to work out each session's change on the one before, then newest first.
  const chrono = history
    .filter((t) => t._id)
    .sort((a, b) => a.endTime - b.endTime);
  const rows: Row[] = chrono
    .map((s, i) => {
      const perf = trainingSessionHasSolve(s) ? (s.performance ?? 0) : null;
      const before = chrono.slice(0, i).findLast(trainingSessionHasSolve);
      const delta =
        perf !== null && before ? perf - (before.performance ?? 0) : null;
      const solved = s.problems.filter(isTrainingProblemCountedSolved).length;
      const date = new Date(s.startTime);
      const mode = formatTrainingModeLabel(
        normalizeTrainingMode(s.trainingMode),
      );
      return {
        s,
        id: s._id!,
        mode,
        solved,
        total: s.problems.length,
        open: solved < s.problems.length,
        avg: Math.round(averageEffectiveProblemRatingForSession(s)),
        perf,
        delta,
        date,
        label: `${mode} session from ${date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`,
      };
    })
    .reverse();

  const counts: Record<Filter, number> = {
    All: rows.length,
    "Needs upsolving": rows.filter((r) => r.open).length,
    Complete: rows.filter((r) => !r.open).length,
  };
  const filtered = rows.filter((r) =>
    filter === "All" ? true : filter === "Complete" ? !r.open : r.open,
  );
  const visible = filtered.slice(0, shown);

  const totalSolved = rows.reduce((a, r) => a + r.solved, 0);
  const totalProblems = rows.reduce((a, r) => a + r.total, 0);
  const rate = totalProblems
    ? Math.round((totalSolved / totalProblems) * 100)
    : 0;

  const open = (r: Row) => (
    <Link
      href={`/training/session/${r.id}/review`}
      className="u-btn u-btn--sm"
      aria-label={`Open the review of the ${r.label}`}
    >
      Open review
    </Link>
  );
  const delta = (r: Row) =>
    r.delta !== null && (
      <span
        className="rv-delta t-num"
        data-trend={r.delta >= 0 ? "up" : "down"}
        title="Performance change on your last session with a solve"
      >
        {r.delta > 0 ? "+" : ""}
        {r.delta}
      </span>
    );

  const head = (
    <header className="rv-head">
      <div>
        <h1 className="t-eyebrow">Reviews</h1>
        <p className="rv-head__title">Look back before you move on.</p>
        {rows.length > 0 && (
          <p className="rv-head__say">
            <span className="t-num">{rows.length}</span> sessions.{" "}
            <span className="t-num">{counts["Needs upsolving"]}</span> still
            have a problem left. <span className="t-num">{rate}%</span> of
            every problem solved.
          </p>
        )}
      </div>
      {rows.length > 0 && (
        <div className="rv-head__side">
          <Link href="/training" className="u-btn">
            Start a training session <ArrowUpRight />
          </Link>
          <div className="rv-tabs" role="tablist" aria-label="Show sessions">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={filter === f}
                onClick={() => {
                  setFilter(f);
                  setShown(PAGE);
                }}
              >
                {f} <span className="t-num">{counts[f]}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );

  if (error)
    return (
      <>
        <PageHead eyebrow="Reviews" title="Look back before you move on." />
        <div role="alert">
          <EmptyState
            title="Your sessions did not load."
            action={
              <Button variant="outline" onClick={() => void refresh()}>
                <RotateCw />
                Try again
              </Button>
            }
          >
            We could not reach your saved sessions. Try again in a minute.
          </EmptyState>
        </div>
      </>
    );

  if (rows.length === 0)
    return (
      <>
        <PageHead eyebrow="Reviews" title="Look back before you move on." />
        <EmptyState
          title="Your session history starts here."
          action={
            <Link href="/training" className="u-btn u-btn--primary">
              Start a training session <ArrowUpRight />
            </Link>
          }
        >
          Finish a training session and its review lands here: every problem,
          how long it took, and what to do about it.
        </EmptyState>
      </>
    );

  // Group the visible rows by month, keeping order.
  const months: [string, Row[]][] = [];
  for (const r of visible) {
    const k = monthKey(r.date);
    if (months.at(-1)?.[0] === k) months.at(-1)![1].push(r);
    else months.push([k, [r]]);
  }

  return (
    <>
      {head}

      {visible.length === 0 && (
        <p className="t-muted py-10">No sessions in this view.</p>
      )}

      {/* A big month marker, then one wide line per session. */}
      {months.map(([month, list]) => (
          <section key={month} className="rv-a" aria-label={month}>
            <h2 className="rv-a__month">
              {month}
              <span className="t-num">
                {list.length} {list.length === 1 ? "session" : "sessions"}
              </span>
            </h2>
            <ul>
              {list.map((r) => (
                <li key={r.id} className="rv-a__row" data-open={r.open || undefined}>
                  <span className="rv-a__day">
                    <b className="t-num">{r.date.getDate()}</b>
                    <small>
                      {r.date.toLocaleDateString(undefined, { weekday: "short" })}
                    </small>
                  </span>
                  <span className="rv-a__mode">
                    <b>{r.mode}</b>
                    <small className="t-num">
                      avg {r.avg} ·{" "}
                      {r.date.toLocaleTimeString(undefined, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </small>
                  </span>
                  <SessionSlots session={r.s} wasUpsolved={wasUpsolved} />
                  <span className="rv-a__score t-num">
                    {r.solved}
                    <small>/{r.total}</small>
                  </span>
                  <span className="rv-a__perf t-num">
                    {r.perf ?? "-"}
                    {delta(r)}
                  </span>
                  {open(r)}
                </li>
              ))}
            </ul>
          </section>
        ))}

      {filtered.length > shown && (
        <div className="mt-10 flex justify-center">
          <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
            Show {Math.min(PAGE, filtered.length - shown)} more
          </Button>
        </div>
      )}

    </>
  );
}
