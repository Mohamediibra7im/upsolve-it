"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Flame, Timer } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  clock,
  monthGrid,
  shiftMonth,
  timeLeft,
} from "@/components/features/daily/calendar";
import { useToast } from "@/components/providers/Toast";
import useDaily, { useDailyAutoCheck, type Daily } from "@/hooks/data/useDaily";
import { cn } from "@/lib/utils";
import { rankKey } from "@/utils/rank";

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const JUDGE = { codeforces: "Codeforces", atcoder: "AtCoder" };
const utc = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    ...options,
  });

/**
 * A month of the streak, one square per day. A day that had problems opens
 * them; the calendar goes back to the first such day and no further.
 */
function Month({ daily, onPick }: { daily: Daily; onPick: () => void }) {
  const [month, setMonth] = useState(daily.today.slice(0, 7));
  const first = daily.firstDay ?? daily.today;
  return (
    <div className="u-month">
      <div className="flex items-center justify-between">
        <span className="u-acct-lbl">
          {utc(`${month}-01`, { month: "long", year: "numeric" })}
        </span>
        <span className="flex gap-1">
          <button
            type="button"
            aria-label="Earlier month"
            className="u-month__nav"
            disabled={month <= first.slice(0, 7)}
            onClick={() => setMonth(shiftMonth(month, -1))}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            aria-label="Later month"
            className="u-month__nav"
            disabled={month >= daily.today.slice(0, 7)}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            <ChevronRight />
          </button>
        </span>
      </div>
      <div className="u-month__grid">
        {monthGrid(month, daily.solvedDays, daily.today).map((cell, i) => {
          if (!cell) return <span key={i} />;
          const label = `${utc(cell.day, { day: "numeric", month: "long" })}, ${
            {
              solved: "solved",
              today: "today, not solved yet",
              missed: "missed",
              before: "not played",
              future: "to come",
            }[cell.state]
          }`;
          return cell.day > daily.today || cell.day < first ? (
            <span
              key={i}
              className="u-day"
              data-state={cell.state}
              aria-label={label}
              title={label}
            />
          ) : (
            <Link
              key={i}
              href={
                cell.day === daily.today ? "/daily" : `/daily?day=${cell.day}`
              }
              onClick={onPick}
              className="u-day"
              data-state={cell.state}
              aria-label={label}
              title={label}
            />
          );
        })}
      </div>
    </div>
  );
}

/** Today's two problems side by side: the rating leads, in its rank's colour. */
function Problems({ daily }: { daily: Daily }) {
  if (!daily.problems.length)
    return (
      <p className="t-sm t-muted">
        Today’s problems could not be reached. Try again in a minute.
      </p>
    );
  return (
    <ul className="u-dailyp">
      {daily.problems.map((p) => {
        const solved = daily.solvedJudge === p.judge;
        return (
          <li
            key={p.judge}
            data-rank={rankKey(p.rating)}
            data-solved={solved || undefined}
          >
            {solved && <Check className="u-dailyp__tick" aria-hidden="true" />}
            <b className="u-dailyp__rating">
              {p.judge === "atcoder" ? (
                <span
                  className="u-est"
                  title="Estimated from its AtCoder difficulty, on the Codeforces scale"
                >
                  {p.rating}
                  <span className="sr-only">, estimated</span>
                </span>
              ) : (
                p.rating
              )}
            </b>
            <span className="min-w-0 break-words font-semibold">{p.name}</span>
            <span className="u-acct-lbl">
              {JUDGE[p.judge]}
              {solved && " · solved"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The daily streak in the top bar: a flame with the number of days in a row.
 * It opens on today's two problems, the way to them beside a running clock,
 * then the streak and its month.
 */
export default function DailyStreak() {
  const { daily } = useDaily();
  // The flame is on every page, so this is where the accept is looked for.
  const { toast } = useToast();
  useDailyAutoCheck((kept) =>
    toast({
      title: "Day kept.",
      description: `${days(kept.current)} in a row.`,
      variant: "success",
    }),
  );
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  // the clock only runs while the menu shows it
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [open]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          aria-label={
            daily
              ? `Daily streak: ${days(daily.current)}, ${daily.done ? "done today" : "today not done yet"}`
              : "Daily streak"
          }
          className="u-acct-trigger u-streak"
          data-done={daily?.done || undefined}
        >
          <Flame aria-hidden="true" />
          {daily && <b className="t-num">{daily.current}</b>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={0}
        // on a phone the menu is a sheet as wide as the screen: keep it off the edges
        collisionPadding={12}
        className="u-acct u-daily"
      >
        {!daily ? (
          <p className="t-sm t-muted p-4">Loading your streak…</p>
        ) : (
          <>
            <div className="u-daily__part grid gap-3">
              <span className="u-acct-lbl">Today</span>
              <Problems daily={daily} />
              <div className="u-daily__go">
                <Link
                  href="/daily"
                  onClick={close}
                  className={cn("u-btn", !daily.done && "u-btn--primary")}
                >
                  {daily.done
                    ? "Open today’s problems"
                    : "Solve today’s problem"}
                </Link>
                <span
                  className="u-daily__clock"
                  role="timer"
                  aria-label={`${daily.done ? "Next problems in" : "Time left today:"} ${timeLeft(daily.resetsAt - now)}`}
                  title={daily.done ? "Until the next problems" : "Left today"}
                >
                  <Timer aria-hidden="true" />
                  <b className="t-num">{clock(daily.resetsAt - now)}</b>
                </span>
              </div>
            </div>
            <div className="u-daily__part u-daily__strip">
              <p className="u-streakfig">
                <b>{daily.current}</b>
                <span>
                  day streak
                  <small>Best {days(daily.best)}</small>
                </span>
              </p>
              <Month daily={daily} onPick={close} />
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
