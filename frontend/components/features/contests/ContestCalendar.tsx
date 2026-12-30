"use client";

import {
  type MouseEvent,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Globe } from "lucide-react";
import BrandIcon from "@/components/shared/BrandIcon";
import { EmptyState } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import {
  JUDGES,
  JUDGE_NAMES,
  type Judge,
  type UpcomingContest,
} from "@/types/Contest";

const JUDGE_SCHEDULES: Record<Judge, string> = {
  codeforces: "https://codeforces.com/contests",
  atcoder: "https://atcoder.jp/contests/",
};

const AFTER = [
  { title: "Take it", text: "On the judge, as usual" },
  { title: "Sync", text: "We read your submissions" },
  { title: "Upsolve", text: "The misses wait in your queue" },
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAY_MS = 24 * 60 * 60 * 1000;
const MONDAY_FIRST = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const pad = (n: number) => n.toString().padStart(2, "0");

/**
 * A moment as a calendar day ("2026-11-28") and a clock time ("21:00") in a
 * time zone. Only numbers are taken from Intl; the names are ours, so the
 * server and every browser write the same text.
 */
function clockIn(zone: string) {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return (ms: number) => {
    const part: Record<string, string> = {};
    for (const { type, value } of format.formatToParts(ms)) part[type] = value;
    return {
      day: `${part.year}-${part.month}-${part.day}`,
      time: `${part.hour}:${part.minute}`,
    };
  };
}

/** The names of a calendar day written as "2026-11-28". */
/** "Sat 9 Jan": the judges list a few months at most, so no year. */
function dayLabel(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTH_NAMES[date.getUTCMonth()].slice(0, 3)}`;
}

/** "Cairo time, GMT+2" */
function zoneLabel(zone: string, ms: number) {
  if (zone === "UTC") return "UTC";
  const offset = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    timeZoneName: "shortOffset",
  })
    .formatToParts(ms)
    .find((part) => part.type === "timeZoneName")?.value;
  // "Etc/GMT-3" names no place, and its sign is the wrong way round
  const city = zone.startsWith("Etc/")
    ? ""
    : zone.split("/").pop()!.replace(/_/g, " ");
  return [city && `${city} time`, offset].filter(Boolean).join(", ");
}

/** A round's length: "1h 40m", "4h", "7 days". */
function lengthOf(minutes: number) {
  if (minutes >= 2 * 24 * 60) {
    const days = minutes / (24 * 60);
    return `${Number.isInteger(days) ? days : days.toFixed(1)} days`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(" ") || "0m";
}

const split = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
};

/** The two largest units of a wait: "3d 14h", "5h 02m", "12m". */
function waitOf(ms: number) {
  const { d, h, m } = split(ms);
  return d ? `${d}d ${h}h` : h ? `${h}h ${pad(m)}m` : `${Math.max(1, m)}m`;
}

/** The wait as a scoreboard: one dark tile per unit, the unit named under it. */
function Countdown({ ms }: { ms: number }) {
  const { d, h, m, s } = split(ms);
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`${d} days, ${h} hours, ${m} minutes, ${s} seconds`}
      className="grid w-full grid-cols-4 gap-2 sm:w-[380px]"
    >
      {(
        [
          ["days", d],
          ["hours", h],
          ["minutes", m],
          ["seconds", s],
        ] as const
      ).map(([unit, value]) => (
        <span key={unit} aria-hidden="true" className="grid gap-1.5">
          <b className="grid h-[72px] place-items-center rounded-sm bg-ink font-heading text-[50px] font-extrabold leading-none tabular-nums text-ground sm:h-16 sm:text-[44px]">
            {pad(value)}
          </b>
          <span className="t-sm t-muted text-center font-medium">{unit}</span>
        </span>
      ))}
    </div>
  );
}

function Fact({
  label,
  value,
  day,
}: {
  label: string;
  value: string;
  day?: string;
}) {
  return (
    <div>
      <dt className="t-sm t-muted font-medium">{label}</dt>
      <dd className="t-num whitespace-nowrap text-2xl font-semibold leading-8 tracking-tight sm:text-[28px]">
        {value}
      </dd>
      {day && <dd className="t-sm t-muted font-medium">{day}</dd>}
    </div>
  );
}

type Round = UpcomingContest & { start: number; day: string; time: string };

const keyOf = (round: UpcomingContest) => `${round.judge}-${round.id}`;

/** "2027-01" moved by whole months. */
function addMonths(month: string, by: number) {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
}

/**
 * One month, small: the index of the rounds below. A day with rounds is a
 * button that opens its round in the list; the other days are only numbers.
 */
function Month({
  month,
  first,
  last,
  today,
  rounds,
  open,
  onMonth,
  onRound,
}: {
  month: string;
  first: string;
  last: string;
  today: string;
  rounds: Round[];
  open?: Round;
  onMonth: (month: string) => void;
  onRound: (round: Round) => void;
}) {
  const start = Date.parse(`${month}-01T00:00:00Z`);
  const blanks = (new Date(start).getUTCDay() + 6) % 7;
  const length =
    (Date.parse(`${addMonths(month, 1)}-01T00:00:00Z`) - start) / DAY_MS;
  const name = MONTH_NAMES[Number(month.slice(5)) - 1];
  return (
    <section aria-labelledby="month" className="w-full max-w-[560px]">
      <div className="mb-3.5 flex items-center gap-2">
        <h2 id="month" aria-live="polite" className="t-h1 mr-auto">
          {name}
        </h2>
        <button
          type="button"
          aria-label="Previous month"
          disabled={month <= first}
          onClick={() => onMonth(addMonths(month, -1))}
          className="u-btn u-btn--icon"
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Next month"
          disabled={month >= last}
          onClick={() => onMonth(addMonths(month, 1))}
          className="u-btn u-btn--icon"
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {MONDAY_FIRST.map((weekday) => (
          <span
            key={weekday}
            aria-hidden="true"
            className="t-sm t-muted text-center font-medium"
          >
            {weekday}
          </span>
        ))}
        {Array.from({ length }, (_, i) => {
          const day = `${month}-${pad(i + 1)}`;
          const here = rounds.filter((round) => round.day === day);
          const tile =
            "grid aspect-square place-content-center justify-items-center gap-0.5 font-heading text-xl font-extrabold leading-none tabular-nums sm:gap-1 sm:text-2xl";
          const column = i === 0 ? { gridColumnStart: blanks + 1 } : undefined;
          if (!here.length)
            return (
              <span
                key={day}
                aria-hidden="true"
                style={column}
                className={cn(
                  tile,
                  day === today
                    ? "shadow-[inset_0_0_0_2px_var(--line-strong)]"
                    : "text-ink-faint",
                )}
              >
                {i + 1}
              </span>
            );
          const at = open ? here.indexOf(open) : -1;
          return (
            <button
              key={day}
              type="button"
              style={column}
              aria-pressed={at >= 0}
              aria-label={`${i + 1} ${name}, ${here.length} ${here.length === 1 ? "round" : "rounds"}`}
              // a second press goes on to the day's next round
              onClick={() => onRound(here[(at + 1) % here.length])}
              className={cn(
                tile,
                "[clip-path:polygon(9px_0,100%_0,100%_100%,0_100%,0_9px)] focus-visible:-outline-offset-4",
                at >= 0 ? "u-inverse" : "bg-surface-sunk hover:bg-line",
              )}
            >
              {i + 1}
              <span className="flex gap-px sm:gap-1">
                {here.slice(0, 2).map((round) => (
                  <BrandIcon
                    key={keyOf(round)}
                    name={round.judge}
                    className="size-3.5 sm:size-4"
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** One line of the poster: the sooner the round, the larger its name. */
function Line({
  round,
  now,
  open,
  end,
  onToggle,
}: {
  round: Round;
  now: number;
  open: boolean;
  end: { day: string; time: string };
  onToggle: () => void;
}) {
  const id = keyOf(round);
  const wait = round.start - now;
  return (
    <li
      id={`round-${id}`}
      className={cn(
        "scroll-mt-24 border-t",
        open
          ? "u-inverse -mx-[var(--gutter)] border-transparent px-[var(--gutter)] sm:mx-0 sm:px-6 sm:[clip-path:polygon(9px_0,100%_0,100%_100%,0_100%,0_9px)] [&+li]:border-transparent"
          : "border-line-strong",
      )}
    >
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? `facts-${id}` : undefined}
          onClick={onToggle}
          className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 text-left focus-visible:-outline-offset-4 sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:gap-x-5 lg:grid-cols-[150px_minmax(0,1fr)_auto] lg:gap-x-8"
        >
          <span className="t-num t-muted whitespace-nowrap text-sm leading-5">
            <b className="font-semibold text-ink sm:block">
              {dayLabel(round.day)}
            </b>{" "}
            <time dateTime={round.startsAt}>{round.time}</time>
          </span>
          <span
            id={`name-${id}`}
            className={cn(
              "col-span-2 min-w-0 text-balance break-words font-heading font-extrabold uppercase sm:col-span-1",
              !open && "group-hover:text-accent-ink",
              wait < 8 * DAY_MS
                ? "text-[clamp(34px,4.5vw,72px)]"
                : wait < 15 * DAY_MS
                  ? "text-[clamp(27px,3vw,46px)]"
                  : "text-[clamp(23px,2.1vw,32px)]",
              // last: a font size before it would take it away
              "leading-[1.02]",
            )}
          >
            {round.name}
          </span>
          <span className="col-start-2 row-start-1 flex items-center gap-3.5 sm:col-start-3">
            <BrandIcon name={round.judge} className="size-6" />
            <span className="sr-only">{JUDGE_NAMES[round.judge]}</span>
            {/* open, the countdown says it */}
            {!open && (
              <span className="t-num t-muted whitespace-nowrap text-right text-sm font-semibold sm:min-w-[68px]">
                <span className="sr-only">in </span>
                {waitOf(wait)}
              </span>
            )}
          </span>
        </button>
      </h2>
      {open && (
        <div
          id={`facts-${id}`}
          role="region"
          aria-labelledby={`name-${id}`}
          className="flex flex-wrap items-center justify-between gap-x-12 gap-y-5 pb-6 pt-1 xl:pl-[182px]"
        >
          <Countdown ms={wait} />
          <dl className="flex w-full justify-between gap-x-3 sm:w-auto sm:gap-x-10">
            <Fact label="Starts" value={round.time} day={dayLabel(round.day)} />
            <Fact label="Ends" value={end.time} day={dayLabel(end.day)} />
            <Fact label="Length" value={lengthOf(round.durationMinutes)} />
          </dl>
          <a
            href={round.url}
            target="_blank"
            rel="noopener noreferrer"
            className="u-btn u-btn--primary h-11 max-sm:w-full"
          >
            <BrandIcon name={round.judge} className="size-5" />
            Open on {JUDGE_NAMES[round.judge]}
          </a>
        </div>
      )}
    </li>
  );
}

const hrefOf = (judge: Judge | null) =>
  judge ? `/contests?judge=${judge}` : "/contests";

/**
 * The filter is a real link, so it can be copied or opened in a new tab. A
 * plain click only rewrites the address: the rounds are already on the page,
 * and useSearchParams follows the address.
 */
function pick(event: MouseEvent<HTMLAnchorElement>, judge: Judge | null) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  window.history.replaceState(null, "", hrefOf(judge));
}

const noStore = () => () => {};
const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "UTC";

/**
 * The line-up: every round on one poster, soonest first, one of them open with
 * its countdown, and a small month as the index. The server writes it in UTC
 * as of `renderedAt`; the browser then moves it to the visitor's own time zone
 * and keeps the clock.
 */
export default function ContestCalendar({
  contests,
  unavailable,
  renderedAt,
}: {
  /** Every judge's rounds, soonest first. */
  contests: UpcomingContest[];
  unavailable: Judge[];
  renderedAt: number;
}) {
  // ?judge= names one judge; anything else is all of them
  const asked = useSearchParams().get("judge");
  const judge = JUDGES.find((j) => j === asked) ?? null;
  const zone = useSyncExternalStore(noStore, browserZone, serverZone);
  const [now, setNow] = useState(renderedAt);
  // the open round; none picked is the next one, null is all closed
  const [picked, setPicked] = useState<string | null>();
  const [turned, setTurned] = useState<string>();
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const at = useMemo(() => clockIn(zone), [zone]);

  const upcoming: Round[] = contests
    .map((contest) => {
      const start = Date.parse(contest.startsAt);
      return { ...contest, start, ...at(start) };
    })
    .filter((contest) => contest.start > now);
  const shown = judge ? upcoming.filter((c) => c.judge === judge) : upcoming;
  const missing = unavailable.filter((j) => !judge || j === judge);
  // a picked round that has started, or is filtered out, gives way to the next
  const open =
    picked === null
      ? undefined
      : (shown.find((round) => keyOf(round) === picked) ?? shown[0]);

  const today = at(now).day;
  const firstMonth = today.slice(0, 7);
  const lastMonth = shown.at(-1)?.day.slice(0, 7) ?? firstMonth;
  const month =
    turned && turned >= firstMonth && turned <= lastMonth
      ? turned
      : (shown[0]?.day.slice(0, 7) ?? firstMonth);

  const openRound = (round: Round) => {
    setPicked(keyOf(round));
    // the round open above it closes, so the page moves: keep this one in view
    requestAnimationFrame(() =>
      document
        .getElementById(`round-${keyOf(round)}`)
        ?.scrollIntoView?.({ block: "nearest" }),
    );
  };

  return (
    <>
      <header
        className={cn(
          "grid items-end gap-x-16 gap-y-8 pb-8 pt-10 lg:pb-12 lg:pt-14",
          shown.length > 0 &&
            "lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_420px]",
        )}
      >
        <div>
          <h1 className="-ml-[0.03em] text-balance font-heading text-[clamp(72px,12.6vw,214px)] font-extrabold uppercase leading-[0.84] tracking-[-0.015em]">
            Upcoming rounds.
          </h1>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-9">
            <nav
              aria-label="Judge"
              className="u-seg max-sm:grid max-sm:w-full max-sm:grid-cols-[auto_auto_auto]"
            >
              {[null, ...JUDGES].map((option) => (
                <a
                  key={option ?? "all"}
                  href={hrefOf(option)}
                  onClick={(event) => pick(event, option)}
                  aria-current={judge === option ? "page" : undefined}
                >
                  {option && (
                    <BrandIcon name={option} className="size-4 max-sm:hidden" />
                  )}
                  {option ? JUDGE_NAMES[option] : "All"}{" "}
                  {option
                    ? upcoming.filter((c) => c.judge === option).length
                    : upcoming.length}
                </a>
              ))}
            </nav>
            <p className="t-muted flex items-center gap-2 whitespace-nowrap text-sm">
              <Globe aria-hidden="true" className="size-4" />
              <span className="sr-only">Times are in</span>
              {zoneLabel(zone, now)}
            </p>
          </div>
        </div>
        {shown.length > 0 && (
          <Month
            month={month}
            first={firstMonth}
            last={lastMonth}
            today={today}
            rounds={shown}
            open={open}
            onMonth={setTurned}
            onRound={openRound}
          />
        )}
      </header>

      {missing.map((j) => (
        <div
          key={j}
          role="status"
          className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 bg-surface-sunk py-2.5 pl-4 pr-2.5 font-semibold"
        >
          {JUDGE_NAMES[j]} rounds are missing: its schedule could not be read
          <a
            href={JUDGE_SCHEDULES[j]}
            target="_blank"
            rel="noopener noreferrer"
            className="u-btn"
          >
            <BrandIcon name={j} className="size-5" />
            See them on {JUDGE_NAMES[j]}
          </a>
        </div>
      ))}

      {shown.length ? (
        <ol aria-label="Rounds, soonest first">
          {shown.map((round) => (
            <Line
              key={keyOf(round)}
              round={round}
              now={now}
              open={round === open}
              end={at(round.start + round.durationMinutes * 60 * 1000)}
              onToggle={() =>
                round === open ? setPicked(null) : openRound(round)
              }
            />
          ))}
        </ol>
      ) : (
        <EmptyState
          title="No rounds to show"
          action={
            judge && (
              <a
                href={hrefOf(null)}
                onClick={(event) => pick(event, null)}
                className="u-btn u-btn--sm"
              >
                Show every judge
              </a>
            )
          }
        >
          {missing.length
            ? "The schedule could not be read just now. Try again in a few minutes."
            : judge
              ? `${JUDGE_NAMES[judge]} has no upcoming round listed.`
              : "Neither judge has an upcoming round listed."}
        </EmptyState>
      )}

      <section
        aria-labelledby="after-the-round"
        className="mt-12 grid gap-x-10 gap-y-6 lg:mt-16 lg:grid-cols-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:flex-col lg:items-start lg:justify-start">
          <h2 id="after-the-round" className="t-h2">
            After the round
          </h2>
          <Link href="/upsolve" className="u-btn">
            Open your queue
          </Link>
        </div>
        <ol className="grid gap-x-10 gap-y-6 sm:grid-cols-3 lg:col-span-3">
          {AFTER.map((step, i) => (
            <li
              key={step.title}
              className="grid grid-cols-[32px_minmax(0,1fr)] content-start gap-x-3.5 gap-y-1 sm:grid-cols-1"
            >
              <span className="u-step sm:mb-2" aria-hidden="true">
                {i + 1}
              </span>
              <b className="t-h2">{step.title}</b>
              <span className="t-muted max-sm:col-start-2">{step.text}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
