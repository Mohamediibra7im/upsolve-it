"use client";

import Link from "next/link";
import type { ReactElement, ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import UserAvatar from "@/components/shared/UserAvatar";
import type { AdminStats } from "@/hooks/admin/useAdminStats";
import { Bar as Meter, Rank, Stat } from "@/components/ui/kit";

const ACTIVITY_SERIES = [
  { key: "users", name: "Sign-ups", color: "var(--accent-ink)" },
  { key: "sessions", name: "Sessions", color: "var(--solved)" },
  { key: "upsolves", name: "Upsolves", color: "var(--pending)" },
] as const;

const tick = {
  fontSize: 11,
  fill: "var(--ink-muted)",
  fontFamily: "var(--font-mono)",
};

const fmt = (value: number) => value.toLocaleString("en-US");
const pct = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string | number; value?: string | number }[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="t-sm min-w-36 rounded-md border border-line-strong bg-surface px-3 py-2 shadow-pop">
      {label && <b className="mb-1 block">{label}</b>}
      {payload.map((item) => (
        <div key={item.name} className="flex justify-between gap-4">
          <span className="t-muted">{item.name}</span>
          <span className="t-num">
            {typeof item.value === "number" ? fmt(item.value) : item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

/** An open section: a heading over a hairline, no box around it. */
function Section({
  title,
  aside,
  className,
  children,
}: {
  title: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3 border-b border-line pb-3">
        <h2 className="t-h2">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Chart({
  loading,
  height = 280,
  children,
}: {
  loading: boolean;
  height?: number;
  children: ReactElement;
}) {
  return loading ? (
    <div
      className="animate-pulse bg-surface-sunk"
      style={{ height }}
      aria-hidden="true"
    />
  ) : (
    <div className="min-w-0" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

const frame = [
  <CartesianGrid key="grid" vertical={false} stroke="var(--line)" />,
  <XAxis
    key="x"
    dataKey="label"
    tickLine={false}
    axisLine={false}
    tick={tick}
    minTickGap={16}
  />,
  <YAxis
    key="y"
    allowDecimals={false}
    tickLine={false}
    axisLine={false}
    width={40}
    tick={tick}
  />,
];

/** A labelled share bar: the part, its percent, and the whole it is out of. */
function Share({
  label,
  part,
  whole,
}: {
  label: string;
  part: number;
  whole: number;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="t-sm flex justify-between">
        <span>{label}</span>
        <span className="t-num t-muted">
          {fmt(part)} · {pct(part, whole)}%
        </span>
      </div>
      <Meter value={pct(part, whole)} label={`${label} share`} />
    </div>
  );
}

export function AdminDashboardView({
  stats,
  statsLoading,
}: Readonly<{ stats: AdminStats; statsLoading: boolean }>) {
  const n = (value: number) => (statsLoading ? "–" : fmt(value));
  // ratings are written without a thousands separator, as on Codeforces
  const r = (value: number) => (statsLoading ? "–" : String(Math.round(value)));
  const range = `${stats.days} days`;
  const inRange = stats.activityTrend.reduce(
    (sum, day) => ({
      users: sum.users + day.users,
      sessions: sum.sessions + day.sessions,
      upsolves: sum.upsolves + day.upsolves,
    }),
    { users: 0, sessions: 0, upsolves: 0 },
  );

  // what an admin should look at, each linking to where it is handled
  const attention: [string, number, string][] = [
    ["Unverified handles", stats.unverifiedUsers, "/admin/users"],
    ["Sessions open now", stats.activeTrainings, "/admin/users"],
    ["Abandoned sessions", stats.abandonedTrainings, "/admin/users"],
    ["Admins", stats.adminUsers, "/admin/users"],
  ];

  return (
    <div className="grid gap-12">
      {/* 1. The pulse: who is here and practising */}
      <div className="u-strip border-y border-line">
        <Stat
          label="Users"
          value={n(stats.totalUsers)}
          sub={`${n(inRange.users)} joined in the last ${range}`}
        />
        <Stat
          label="Active today"
          value={n(stats.dailyActiveUsers)}
          sub="Started a session in 24 hours"
        />
        <Stat
          label="Active this week"
          value={n(stats.weeklyActiveUsers)}
          sub={`${n(stats.activeUsers)} in 30 days`}
        />
        <Stat
          label="Sessions"
          value={n(stats.totalTrainings)}
          sub={`${n(inRange.sessions)} in the last ${range}`}
        />
        <Stat
          label="Solve rate"
          value={statsLoading ? "–" : stats.solvingRate}
          unit={statsLoading ? undefined : "%"}
          sub={`${n(stats.solvedTrainingProblems)} of ${n(stats.totalTrainingProblems)} problems`}
        />
      </div>

      {/* 2. Activity over the range beside the people driving it */}
      <div className="grid gap-12 lg:grid-cols-12">
        <Section
          className="lg:col-span-8"
          title={`Activity, last ${range}`}
          aside={
            <ul className="t-sm t-muted flex flex-wrap gap-4">
              {ACTIVITY_SERIES.map((s) => (
                <li key={s.key} className="flex items-center gap-2">
                  <i
                    aria-hidden="true"
                    className="size-2"
                    style={{ background: s.color }}
                  />
                  {s.name}{" "}
                  <span className="t-num text-ink">{n(inRange[s.key])}</span>
                </li>
              ))}
            </ul>
          }
        >
          <Chart loading={statsLoading} height={300}>
            <LineChart
              data={stats.activityTrend}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              {frame}
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: "var(--line-strong)" }}
              />
              {ACTIVITY_SERIES.map((s) => (
                <Line
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          </Chart>
        </Section>

        <Section
          className="lg:col-span-4"
          title="Most active"
          aside={<span className="t-sm t-muted">Last 30 days</span>}
        >
          {stats.topUsers.length ? (
            <ol className="grid">
              {stats.topUsers.map((u, i) => {
                const name = u.codeforcesHandle || u.username || "Unknown";
                return (
                  <li
                    key={u._id}
                    className="flex items-center gap-3 border-b border-line py-3"
                  >
                    <span className="t-num t-muted w-4">{i + 1}</span>
                    <UserAvatar {...u} size={32} />
                    <Link
                      href={`/admin/users?q=${encodeURIComponent(name)}`}
                      className="min-w-0 flex-1 hover:underline"
                    >
                      <b className="block truncate">{name}</b>
                      <Rank rating={u.rating} showRating className="t-sm" />
                    </Link>
                    <span className="t-sm t-num text-right">
                      {fmt(u.solved)} solved
                      <span className="t-muted block">
                        {fmt(u.sessions)} sessions
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="t-muted">
              {statsLoading ? "Loading…" : "Nobody practised in 30 days."}
            </p>
          )}
        </Section>
      </div>

      {/* 3. Who the users are */}
      <div className="grid gap-12 lg:grid-cols-12">
        <Section
          className="lg:col-span-6"
          title="Rating distribution"
          aside={
            <span className="t-sm t-muted">
              Average <span className="t-num">{r(stats.averageRating)}</span>
            </span>
          }
        >
          <Chart loading={statsLoading} height={240}>
            <BarChart
              data={stats.ratingBands}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              {frame}
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ fill: "var(--surface-sunk)" }}
              />
              <Bar
                dataKey="count"
                name="Users"
                fill="var(--accent-ink)"
                isAnimationActive={false}
              />
            </BarChart>
          </Chart>
        </Section>

        <Section className="lg:col-span-3" title="Judges">
          <div className="grid gap-4">
            <Share
              label="Codeforces"
              part={stats.judges.codeforces}
              whole={stats.totalUsers}
            />
            <Share
              label="AtCoder"
              part={stats.judges.atcoder}
              whole={stats.totalUsers}
            />
            <Share
              label="Both"
              part={stats.judges.both}
              whole={stats.totalUsers}
            />
            <Share
              label="Verified Codeforces"
              part={stats.verifiedUsers}
              whole={stats.totalUsers}
            />
          </div>
        </Section>

        <Section className="lg:col-span-3" title="Needs a look">
          <ul className="grid">
            {attention.map(([label, value, href]) => (
              <li key={label}>
                <Link
                  href={href}
                  className="flex items-center justify-between border-b border-line py-3 hover:text-accent-ink"
                >
                  <span>{label}</span>
                  <b className="t-num">{n(value)}</b>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      {/* 4. How they practise */}
      <Section
        title="Training modes"
        aside={
          <span className="t-sm t-muted">
            Performance best{" "}
            <span className="t-num">{r(stats.bestPerformance)}</span>, average{" "}
            <span className="t-num">{r(stats.averagePerformance)}</span>
          </span>
        }
      >
        <div className="overflow-x-auto">
          <table className="u-table">
            <thead>
              <tr>
                <th>Mode</th>
                <th className="num">Sessions</th>
                <th className="num">Solved</th>
                <th className="w-1/3">Share of sessions</th>
              </tr>
            </thead>
            <tbody>
              {stats.trainingModes.map((mode) => (
                <tr key={mode.mode}>
                  <td>
                    <b>{mode.label}</b>
                  </td>
                  <td className="num">{n(mode.sessions)}</td>
                  <td className="num">{n(mode.solved)}</td>
                  <td>
                    <Meter
                      value={pct(mode.sessions, stats.totalTrainings)}
                      label={`${mode.label} share of sessions`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
