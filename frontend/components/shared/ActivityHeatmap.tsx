"use client";

import ClientOnly from "@/components/shared/ClientOnly";
import { useHeatmapData } from "@/hooks/data";
import { cn } from "@/lib/utils";
import type { Training } from "@/types/Training";
import type { UpsolveProblem } from "@/types/UpsolveProblem";
import "./activity-heatmap.css";

const DAY_MS = 86_400_000;
const WEEKDAYS = ["", "Mon", "", "Wed", "", "Fri", ""];

// Below its minimum width the grid scrolls; start at the most recent weeks.
const scrollToEnd = (el: HTMLDivElement | null) => {
  if (el) requestAnimationFrame(() => (el.scrollLeft = el.scrollWidth));
};

const long = (d: Date) => d.toLocaleDateString(undefined, { dateStyle: "medium" });

/** The "Practice activity" panel: one cell per day for the past 12 months, from your sessions and upsolves.
 *  The year runs the full width of the panel, with month and weekday labels and four numbers under it. */
export default function ActivityHeatmap({
  history,
  upsolvedProblems = [],
  className,
}: {
  history: Training[];
  upsolvedProblems?: UpsolveProblem[];
  className?: string;
}) {
  const { values } = useHeatmapData(history, upsolvedProblems);
  const counts = new Map(values.map((v) => [v.date, v.count]));
  const total = values.reduce((sum, v) => sum + v.count, 0);

  // The same window the hook counts: one year back from today, by local day.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const first = new Date(today);
  first.setFullYear(first.getFullYear() - 1);
  const lead = first.getDay();
  const days = Array.from(
    { length: Math.round((today.getTime() - first.getTime()) / DAY_MS) + 1 },
    (_, i) => {
      const date = new Date(
        first.getFullYear(),
        first.getMonth(),
        first.getDate() + i,
      );
      const key = `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")}`;
      return { date, week: Math.floor((i + lead) / 7), count: counts.get(key) ?? 0 };
    },
  );
  const weeks = days.at(-1)!.week + 1;

  const active = days.filter((d) => d.count > 0);
  const best = active.reduce<(typeof days)[number] | null>(
    (top, d) => (!top || d.count > top.count ? d : top),
    null,
  );
  let longestRun = 0;
  let run = 0;
  const byWeekday = Array<number>(7).fill(0);
  for (const d of days) {
    run = d.count > 0 ? run + 1 : 0;
    longestRun = Math.max(longestRun, run);
    byWeekday[d.date.getDay()] += d.count;
  }
  const busiest = byWeekday.indexOf(Math.max(...byWeekday));
  const summary = `${total.toLocaleString()} recorded ${total === 1 ? "milestone" : "milestones"} in the past 12 months`;

  const figures: [string, string | number, string][] = [
    ["Milestones", total, "in the past 12 months"],
    ["Active days", active.length, `${Math.round((active.length / days.length) * 100)}% of the year`],
    ["Best day", best?.count ?? 0, best ? long(best.date) : "No activity yet"],
    ["Longest run", longestRun, longestRun === 1 ? "day in a row" : "days in a row"],
    [
      "Busiest day",
      total
        ? new Date(2024, 0, 7 + busiest).toLocaleDateString(undefined, { weekday: "long" })
        : "-",
      "of the week",
    ],
  ];

  return (
    <section className={cn("u-panel act", className)} aria-labelledby="activity-title">
      <div className="u-panel__head">
        <h2 id="activity-title" className="t-h2">
          Practice activity
        </h2>
        <span className="u-heat-legend" aria-hidden="true">
          Less
          {[0, 1, 2, 3, 4].map((level) => (
            <i key={level} style={{ background: `var(--heat-${level})` }} />
          ))}
          More
        </span>
      </div>
      <ClientOnly>
        <div className="act__scroll" ref={scrollToEnd}>
          <div
            className="act__grid"
            style={{ gridTemplateColumns: `28px repeat(${weeks}, minmax(0, 1fr))` }}
            role="img"
            aria-label={`Practice activity by day: ${summary}`}
          >
            {days
              .filter((d) => d.date.getDate() === 1 && d.week > 0)
              .map((d) => (
                <span
                  key={`m${d.week}`}
                  className="act__month"
                  style={{ gridColumn: `${d.week + 2} / span 4`, gridRow: 1 }}
                >
                  {d.date.toLocaleDateString(undefined, { month: "short" })}
                </span>
              ))}
            {WEEKDAYS.map(
              (w, row) =>
                w && (
                  <span key={w} className="act__wday" style={{ gridColumn: 1, gridRow: row + 2 }}>
                    {w}
                  </span>
                ),
            )}
            {days.map(({ date, week, count }, i) => (
              <i
                key={date.getTime()}
                data-l={Math.min(count, 4)}
                data-today={i === days.length - 1 || undefined}
                style={{ gridColumn: week + 2, gridRow: date.getDay() + 2 }}
                title={`${long(date)}: ${count} ${count === 1 ? "milestone" : "milestones"}`}
              />
            ))}
          </div>
        </div>
        <dl className="act__figures">
          {figures.map(([label, value, sub]) => (
            <div key={label}>
              <dt className="t-eyebrow">{label}</dt>
              <dd className="t-num">{value}</dd>
              <dd className="act__sub">{sub}</dd>
            </div>
          ))}
        </dl>
      </ClientOnly>
    </section>
  );
}
