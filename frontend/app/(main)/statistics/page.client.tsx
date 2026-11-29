"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, RotateCw } from "lucide-react";
import {
  byMode,
  byRating,
  byTag,
  comfortZone,
  History,
  ModeLanes,
  ProgressChart,
  RatingSteps,
  TagTiles,
  totals,
} from "@/components/features/statistics";
import ActivityHeatmap from "@/components/shared/ActivityHeatmap";
import Loader from "@/components/shared/Loader";
import UpsolveReminder from "@/components/shared/UpsolveReminder";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHead, Rank } from "@/components/ui/kit";
import { useUser } from "@/hooks/auth";
import { useHistory, useUpsolvedProblems } from "@/hooks/data";
import "./stats.css";

const dash = (v: number | null) => (v === null ? "—" : v);
const signed = (v: number) => (v > 0 ? `+${v}` : String(v));
const since = (ts: number | null) =>
  ts
    ? new Date(ts).toLocaleDateString(undefined, {
        month: "short",
        year: "numeric",
      })
    : "";

export default function StatisticsPage() {
  const { user, isLoading: isUserLoading } = useUser();
  const { history, isLoading, deleteTraining, isDeleting, error, refresh } =
    useHistory();
  const { upsolvedProblems } = useUpsolvedProblems();
  const [isRetrying, setIsRetrying] = useState(false);

  const data = useMemo(() => {
    if (history.length === 0) return null;
    const steps = byRating(history);
    return {
      t: totals(history),
      modes: byMode(history),
      tags: byTag(history, 12),
      steps,
      comfort: comfortZone(steps),
    };
  }, [history]);

  if (isUserLoading || !user) return <Loader fullScreen={false} />;

  const handleRetry = async () => {
    setIsRetrying(true);
    try {
      await refresh();
    } finally {
      setIsRetrying(false);
    }
  };

  const actions = (
    <>
      <Link href="/upsolve" className="u-btn u-btn--sm">
        Open your upsolve queue
      </Link>
      <Link href="/training" className="u-btn u-btn--primary">
        Start a training session <ArrowUpRight />
      </Link>
    </>
  );

  if (isLoading)
    return <Loader fullScreen={false} message="Loading your sessions…" />;

  if (!data)
    return (
      <>
        <PageHead eyebrow="Statistics" title="See the practice paying off." />
        <UpsolveReminder />
        {error ? (
          <div role="alert">
            <EmptyState
              title="Your history did not load."
              action={
                <Button
                  variant="outline"
                  disabled={isRetrying}
                  onClick={handleRetry}
                >
                  <RotateCw />
                  {isRetrying ? "Trying again…" : "Try again"}
                </Button>
              }
            >
              We could not reach your sessions. Try again in a minute.
            </EmptyState>
          </div>
        ) : (
          <EmptyState
            title="Your progress starts here."
            action={
              <Link href="/training" className="u-btn u-btn--primary">
                Start a training session <ArrowUpRight />
              </Link>
            }
          >
            Finish your first session to see your performance, your solve rate
            and how both move over time.
          </EmptyState>
        )}
      </>
    );

  const { t, modes, tags, steps, comfort } = data;
  const perf = t.averagePerformance;

  const sentence = (
    <>
      <span className="t-num">{t.sessions}</span>{" "}
      {t.sessions === 1 ? "session" : "sessions"} since {since(t.first)}.{" "}
      <span className="t-num">{t.solved}</span> of{" "}
      <span className="t-num">{t.problems}</span> problems solved
      {t.trend !== null && (
        <>
          , and your latest session landed{" "}
          <b className="t-num" data-trend={t.trend >= 0 ? "up" : "down"}>
            {signed(t.trend)}
          </b>{" "}
          on the one before
        </>
      )}
      .
    </>
  );

  const figures: [string, ReactNode, ReactNode?][] = [
    ["Average performance", dash(perf)],
    ["Best", dash(t.bestPerformance)],
    ["Latest", dash(t.latestPerformance)],
    ["Solved", t.solved, `/${t.problems}`],
    ["Solve rate", t.rate, "%"],
    ["Avg problem", dash(t.averageRating)],
  ];

  /* The line is the page: numbers sit on it, the rest hangs below. */
  return (
    <>
      <div className="mb-6">
        <UpsolveReminder />
      </div>

      <div className="st-b">
        <section className="st-b__wall" aria-label="Performance over time">
          <div className="st-b__over">
            <div>
              <p className="t-eyebrow">Statistics</p>
              <h1 className="st-b__title">
                <span className="t-num">{dash(perf)}</span> average
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {perf && <Rank rating={perf} />}
                <p className="st-b__say">{sentence}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-3">{actions}</div>
          </div>
          <ProgressChart history={history} height={440} bands />
        </section>

        <dl className="st-b__ticker">
          {figures.map(([label, value, unit]) => (
            <div key={label}>
              <dt className="t-eyebrow">{label}</dt>
              <dd className="t-num">
                {value}
                {unit && <small>{unit}</small>}
              </dd>
            </div>
          ))}
        </dl>

        <div className="st-b__pair">
          <section aria-labelledby="st-steps">
            <h2 id="st-steps" className="t-h2">
              Difficulty ladder
            </h2>
            <p className="t-sm t-muted">
              Column height is how often you met a rating; the lit part is how
              often you solved it.
            </p>
            <div className="mt-6">
              <RatingSteps steps={steps} comfort={comfort} />
            </div>
          </section>
          <section aria-labelledby="st-modes">
            <h2 id="st-modes" className="t-h2">
              Modes
            </h2>
            <div className="mt-2">
              <ModeLanes modes={modes} />
            </div>
          </section>
        </div>

        <section aria-labelledby="st-tags">
          <h2 id="st-tags" className="t-h2">
            Topics
          </h2>
          <p className="t-sm t-muted">
            Your most practised topics, and how often you solve each.
          </p>
          <div className="mt-5">
            <TagTiles tags={tags} />
          </div>
        </section>

        <ActivityHeatmap
          history={history}
          upsolvedProblems={upsolvedProblems}
        />

        <section className="u-panel" aria-labelledby="st-hist">
          <div className="u-panel__head">
            <h2 id="st-hist" className="t-h2">
              Every session
            </h2>
            <span className="t-sm t-muted">Newest first</span>
          </div>
          <History
            history={[...history].sort((a, b) => b.startTime - a.startTime)}
            deleteTraining={deleteTraining}
            isDeleting={isDeleting}
          />
        </section>
      </div>
    </>
  );
}
