"use client";

import {
  Activity,
  CalendarDays,
  Target,
  Timer,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminStats } from "@/hooks/admin/useAdminStats";

/** One number on the overview, with what draws it: a daily trend or a share. */
type Card = {
  label: string;
  value: string;
  unit?: string;
  sub: string;
  Icon: LucideIcon;
  /** Daily counts over the range, oldest first. */
  trend?: number[];
  /** 0 to 100. */
  share?: number;
  shareLabel?: string;
};

const fmt = (value: number) => value.toLocaleString("en-US");
const pct = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

/** A small line of daily counts. Decorative: the number beside it says it. */
function Spark({
  values,
  className,
  fill = false,
}: {
  values: number[];
  className?: string;
  fill?: boolean;
}) {
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const points = values.map(
    (v, i) => `${(i / (values.length - 1)) * 100},${30 - (v / max) * 26}`,
  );
  return (
    <svg
      viewBox="0 0 100 30"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={cn("h-8 w-full overflow-visible", className)}
    >
      {fill && (
        <polygon
          points={`0,30 ${points.join(" ")} 100,30`}
          fill="var(--accent-ink)"
          opacity="0.12"
        />
      )}
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="var(--accent-ink)"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** A share as a thin bar, with its percent for screen readers. */
function Share({ value, label }: { value: number; label: string }) {
  return (
    <span
      role="img"
      aria-label={`${label}: ${value}%`}
      className="block h-1.5 w-full bg-surface-sunk"
    >
      <span
        className="block h-full bg-accent-ink"
        style={{ width: `${Math.max(2, value)}%` }}
      />
    </span>
  );
}

function cardsFor(stats: AdminStats, loading: boolean): Card[] {
  const n = (v: number) => (loading ? "–" : fmt(v));
  const range = `${stats.days} days`;
  const trend = (key: "users" | "sessions" | "upsolves") =>
    stats.activityTrend.map((d) => d[key]);
  const sum = (key: "users" | "sessions" | "upsolves") =>
    trend(key).reduce((a, b) => a + b, 0);
  return [
    {
      label: "Users",
      value: n(stats.totalUsers),
      sub: `+${n(sum("users"))} in the last ${range}`,
      Icon: Users,
      trend: trend("users"),
    },
    {
      label: "Active today",
      value: n(stats.dailyActiveUsers),
      sub: `${pct(stats.dailyActiveUsers, stats.totalUsers)}% of users started a session`,
      Icon: Activity,
      share: pct(stats.dailyActiveUsers, stats.totalUsers),
      shareLabel: "Share of users active today",
    },
    {
      label: "Active this week",
      value: n(stats.weeklyActiveUsers),
      sub: `${n(stats.activeUsers)} in 30 days`,
      Icon: CalendarDays,
      share: pct(stats.weeklyActiveUsers, stats.totalUsers),
      shareLabel: "Share of users active this week",
    },
    {
      label: "Sessions",
      value: n(stats.totalTrainings),
      sub: `${n(sum("sessions"))} in the last ${range}`,
      Icon: Timer,
      trend: trend("sessions"),
    },
    {
      label: "Solve rate",
      value: loading ? "–" : String(stats.solvingRate),
      unit: loading ? undefined : "%",
      sub: `${n(stats.solvedTrainingProblems)} of ${n(stats.totalTrainingProblems)} problems`,
      Icon: Target,
      share: stats.solvingRate,
      shareLabel: "Solve rate",
    },
  ];
}

const Value = ({ card, size }: { card: Card; size: string }) => (
  <b
    className={cn(
      "t-num block font-semibold leading-none tracking-tight",
      size,
    )}
  >
    {card.value}
    {card.unit && (
      <small className="t-muted ml-1 text-[0.45em]">{card.unit}</small>
    )}
  </b>
);

const Visual = ({ card, fill }: { card: Card; fill?: boolean }) =>
  card.trend ? (
    <Spark values={card.trend} fill={fill} />
  ) : card.share !== undefined ? (
    <Share value={card.share} label={card.shareLabel ?? card.label} />
  ) : null;

/** The overview's top numbers as tiles: icon, a volt edge, a trend or share under each. */
export function PulseCards({
  stats,
  loading,
}: {
  stats: AdminStats;
  loading: boolean;
}) {
  const cards = cardsFor(stats, loading);

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {cards.map((card) => (
        <div
          key={card.label}
          className="grid content-between gap-3 border border-line border-t-2 border-t-accent-ink bg-surface p-4"
        >
          <div className="flex items-center justify-between">
            <span className="t-eyebrow">{card.label}</span>
            <span className="grid size-7 place-items-center bg-surface-sunk">
              <card.Icon
                className="size-4 text-accent-ink"
                aria-hidden="true"
              />
            </span>
          </div>
          <Value card={card} size="text-[34px]" />
          <Visual card={card} />
          <p className="t-sm t-muted">{card.sub}</p>
        </div>
      ))}
    </div>
  );
}
