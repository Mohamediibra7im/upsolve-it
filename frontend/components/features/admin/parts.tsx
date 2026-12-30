"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReturnFocus } from "@/hooks/useReturnFocus";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import UserAvatar from "@/components/shared/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { rankKey } from "@/utils/rank";
import { AdminRetry, AdminState } from "./AdminState";

/** As much of an account as a card needs. */
export type Person = {
  _id: string;
  username?: string;
  displayName?: string;
  codeforcesHandle?: string;
  avatar?: string;
  glyphAvatar?: string;
  rating?: number;
};

/** What an account is called in the admin area: the name it logs in with. */
export const nameOf = (u?: Partial<Person> | null) =>
  u?.username || u?.codeforcesHandle || "Unknown";

/** The name a person goes by, when it says more than the one above. */
export const secondName = (u: Person) => {
  const name = nameOf(u);
  return [u.displayName, u.codeforcesHandle].find((n) => n && n !== name) ?? "";
};

const rankColour = (rating?: number) => {
  const key = rankKey(rating);
  return {
    "--rank": key ? `var(--rank-${key})` : "var(--line-strong)",
  } as CSSProperties;
};

/** A round photo in a ring of the person's rank colour. */
export function Face({ user, size = 48 }: { user: Person; size?: number }) {
  return (
    <span className="a-face" style={rankColour(user.rating)}>
      <UserAvatar
        {...user}
        codeforcesHandle={nameOf(user)}
        size={size - 6}
        className="rounded-full"
      />
    </span>
  );
}

/** The rating with a square in its rank's colour. */
export function Rating({ rating }: { rating?: number }) {
  return (
    <span className="a-rating" style={rankColour(rating)}>
      {rating || "Unrated"}
    </span>
  );
}

/** Photo, name and one muted line. The name opens the person's page. */
export function Who({
  user,
  children,
  size = 40,
}: {
  user: Person | null;
  children?: ReactNode;
  size?: number;
}) {
  if (!user)
    return (
      <div className="a-who">
        <span className="a-row__text">
          <b>Deleted account</b>
          {children && <span>{children}</span>}
        </span>
      </div>
    );
  return (
    <div className="a-who">
      <Face user={user} size={size} />
      <span className="a-row__text">
        <Link href={`/admin/users/${user._id}`}>{nameOf(user)}</Link>
        {children && <span>{children}</span>}
      </span>
    </div>
  );
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
type Standing = {
  role?: string;
  locked?: boolean;
  email?: string | null;
  emailVerified?: boolean;
  createdAt?: string;
};
export const notConfirmed = (u: Standing) => !!u.email && !u.emailVerified;
export const isNew = (u: Standing) =>
  Date.now() - (Date.parse(u.createdAt ?? "") || 0) < WEEK_MS;

/** The one thing about an account worth a badge, the most pressing first. */
export function StandingBadge({ user }: { user: Standing }) {
  if (user.locked)
    return (
      <Badge variant="failed">
        <Lock />
        Locked
      </Badge>
    );
  if (user.role === "admin")
    return (
      <Badge className="a-badge--volt">
        <ShieldCheck />
        Admin
      </Badge>
    );
  if (notConfirmed(user))
    return (
      <Badge variant="pending">
        <Mail />
        Not confirmed
      </Badge>
    );
  if (isNew(user))
    return (
      <Badge variant="solved">
        <Sparkles />
        New
      </Badge>
    );
  return null;
}

/** Works, or wants a look. Always with the word. */
export const GoodOrLook = ({ good }: { good: boolean }) =>
  good ? (
    <Badge variant="solved">
      <Check />
      Good
    </Badge>
  ) : (
    <Badge variant="pending">
      <TriangleAlert />
      Look
    </Badge>
  );

/** A panel with its heading, and maybe a line beside it. */
export function Panel({
  title,
  aside,
  children,
  className = "",
}: {
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`u-panel a-panel ${className}`}>
      <div className="a-panel__head">
        <h2 className="t-h2">{title}</h2>
        {aside && <span className="t-sm t-muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** One line on a sunk tile: icon or person, what it is, and what can be done.
 *  On a phone the actions go under it, as wide as the tile. */
export function Row({
  Icon,
  lead = false,
  user,
  title,
  text,
  side,
  pick,
  children,
}: {
  Icon?: LucideIcon;
  /** The first of a list: its icon tile is volt. */
  lead?: boolean;
  user?: Person | null;
  title?: ReactNode;
  text?: ReactNode;
  /** A badge or a time: stays on the same line on a phone. */
  side?: ReactNode;
  /** Makes the line one that can be chosen, with a box in front. */
  pick?: { label: string; chosen: boolean; onChoose: () => void };
  /** Buttons. */
  children?: ReactNode;
}) {
  return (
    <li className="a-row" data-chosen={pick?.chosen || undefined}>
      {pick && (
        <label className="a-check">
          <input
            type="checkbox"
            aria-label={pick.label}
            checked={pick.chosen}
            onChange={pick.onChoose}
          />
        </label>
      )}
      {Icon && (
        <span className="a-tile" data-lead={lead || undefined}>
          <Icon aria-hidden="true" />
        </span>
      )}
      {user !== undefined ? (
        <Who user={user}>{text}</Who>
      ) : (
        <span className="a-row__text">
          <b>{title}</b>
          {text && <span>{text}</span>}
        </span>
      )}
      {side && <span className="a-row__side">{side}</span>}
      {children && <span className="a-row__act">{children}</span>}
    </li>
  );
}

/** Nothing in a panel's list. */
export const Quiet = ({ children }: { children: ReactNode }) => (
  <p className="a-quiet">
    <Check aria-hidden="true" />
    {children}
  </p>
);

/** A labelled number on its own tile. */
export function Num({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="u-panel a-num">
      <span>{label}</span>
      <p>
        <b>{typeof value === "number" ? value.toLocaleString("en") : value}</b>
        {note && <small>{note}</small>}
      </p>
    </div>
  );
}

/** Filters, each with how many it keeps. */
export function Chips<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [key: K, label: string, count?: number])[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <div role="group" aria-label={label} className="a-chips">
      {options.map(([key, text, count]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {text}
          {count !== undefined && <span>{count.toLocaleString("en")}</span>}
        </button>
      ))}
    </div>
  );
}

/** A choice of one, on a sunk track: the period of a page. */
export function Period<K extends number>({
  label = "Period",
  options,
  value,
  onChange,
}: {
  label?: string;
  options: readonly (readonly [K, string])[];
  value: K;
  onChange: (value: K) => void;
}) {
  return (
    <div role="group" aria-label={label} className="a-period">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** What a list shows out of how many, and the way to the rest of it. */
export function Pager({
  page,
  pageSize,
  total,
  stay = false,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** One list of several on a page: does not jump to the top of it. */
  stay?: boolean;
  onPage: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  if (last === 1) return null;
  const go = (to: number) => {
    onPage(to);
    if (!stay) scrollTo({ top: 0 });
  };
  return (
    <div className="a-pager">
      <span className="t-sm t-num t-muted">
        {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of{" "}
        {total.toLocaleString("en")}
      </span>
      <nav aria-label="Pages">
        <Button
          variant="outline"
          size="icon"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Next page"
          disabled={page >= last}
          onClick={() => go(page + 1)}
        >
          <ChevronRight />
        </Button>
      </nav>
    </div>
  );
}

/** A list that is all here already, a page at a time. In a panel it is two
 *  across, so its height never depends on the panel beside it. */
export function Paged<T>({
  items,
  size = 6,
  className = "a-rows a-rows--two",
  children,
}: {
  items: readonly T[];
  size?: number;
  className?: string;
  children: (item: T, index: number) => ReactNode;
}) {
  const [at, setAt] = useState(1);
  const list = useRef<HTMLUListElement>(null);
  // a list that got shorter steps back instead of showing nothing
  const page = Math.min(at, Math.max(1, Math.ceil(items.length / size)));
  return (
    <>
      <ul ref={list} className={className}>
        {items.slice((page - 1) * size, page * size).map(children)}
      </ul>
      <Pager
        stay
        page={page}
        pageSize={size}
        total={items.length}
        onPage={(to) => {
          setAt(to);
          // on a phone the list is taller than the screen: back to its start
          if (list.current && list.current.getBoundingClientRect().top < 0)
            list.current.scrollIntoView();
        }}
      />
    </>
  );
}

const day = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** A round number at or above the highest bar: 1, 2 or 5 times a power of ten. */
export function ceiling(max: number) {
  if (max <= 5) return 5;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 3, 4, 5, 6, 8, 10].find((n) => n * power >= max)! * power;
}

/** One bar for each day, the last one volt. The line above the chart says the
 *  day under the pointer; a screen reader gets every day as a list. */
export function DayBars({
  title,
  days,
  unit,
  chosen,
  onChoose,
}: {
  title: string;
  /** Oldest first. */
  days: { day: string; count: number }[];
  /** "1 person", "2 people". */
  unit: [one: string, many: string];
  chosen?: string;
  /** Makes every bar a button. */
  onChoose?: (day: string) => void;
}) {
  const [over, setOver] = useState<string | null>(null);
  const say = (n: number) =>
    `${n.toLocaleString("en")} ${n === 1 ? unit[0] : unit[1]}`;
  const best = days.reduce((a, b) => (b.count >= a.count ? b : a), days[0]);
  const top = ceiling(best.count);
  const shown = days.find((d) => d.day === over);
  const last = days.at(-1)!.day;
  let aside = "Nothing yet";
  if (shown) aside = `${day(shown.day)}: ${say(shown.count)}`;
  else if (best.count)
    aside = `Best day: ${best.day === last ? "today" : day(best.day)}, ${say(best.count)}`;
  return (
    <Panel title={title} aside={aside}>
      <div className="a-chart">
        <div className="a-chart__y" aria-hidden="true">
          {[top, top / 2, 0].map((n) => (
            <span key={n}>{Number.isInteger(n) ? n : ""}</span>
          ))}
        </div>
        <ol
          className="a-chart__bars"
          data-many={days.length > 40 || undefined}
          onPointerLeave={() => setOver(null)}
        >
          {days.map((d) => {
            const bar = (
              <>
                <i
                  className="u-grow-y"
                  style={{ height: `${(d.count / top) * 100}%` }}
                />
                <span className="sr-only">
                  {day(d.day)}: {say(d.count)}
                </span>
              </>
            );
            return (
              <li
                key={d.day}
                data-now={(chosen ?? last) === d.day || undefined}
                onPointerEnter={() => setOver(d.day)}
              >
                {onChoose ? (
                  <button
                    type="button"
                    aria-pressed={chosen === d.day}
                    onFocus={() => setOver(d.day)}
                    onBlur={() => setOver(null)}
                    onClick={() => onChoose(d.day)}
                  >
                    {bar}
                  </button>
                ) : (
                  bar
                )}
              </li>
            );
          })}
        </ol>
        <div className="a-chart__x" aria-hidden="true">
          <span>{day(days[0].day)}</span>
          <span>{day(days[Math.floor(days.length / 2)].day)}</span>
          <span>{day(last)}</span>
        </div>
      </div>
    </Panel>
  );
}

/** Shows a page's data; until there is some, that it loads or that it failed. */
export function Load<T>({
  from,
  what,
  children,
}: {
  from: { data?: T; error?: unknown; mutate: () => unknown };
  /** "people", "rooms": what is being loaded. */
  what: string;
  children: (data: T) => ReactNode;
}) {
  if (from.data)
    return (
      <>
        {!!from.error && (
          <p role="alert" className="a-stale">
            <TriangleAlert aria-hidden="true" />
            <span>
              The last refresh did not work. This is what we had before it.
            </span>
            <Button variant="outline" size="sm" onClick={() => from.mutate()}>
              Try again
            </Button>
          </p>
        )}
        {children(from.data)}
      </>
    );
  if (from.error)
    return (
      <AdminState
        tone="error"
        title={`The ${what} did not load`}
        description="The server did not answer. Try again in a minute."
        action={<AdminRetry onRetry={() => from.mutate()} />}
      />
    );
  return <AdminState tone="loading" title={`Loading ${what}…`} />;
}

export type Question = {
  title: string;
  user?: Person;
  body: ReactNode;
  /** The button that does it. */
  yes: string;
  Icon?: LucideIcon;
  /** Red: takes something away from someone. */
  danger?: boolean;
  /** Answers whether it worked; the question closes either way. */
  run: () => Promise<unknown>;
};

/** Asks before doing. A sheet from the bottom edge on a phone, a small dialog
 *  in the middle of a wider screen. */
export function Ask({
  question,
  onClose,
}: {
  question: Question | null;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root
      open={!!question}
      onOpenChange={(open) => !open && !busy && onClose()}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="a-ask__back" />
        <Dialog.Content
          className="a-ask"
          {...returnFocus}
          onOpenAutoFocus={(e) => {
            returnFocus.onOpenAutoFocus();
            // a stray Enter must not lock or delete anything
            if (!question?.danger) return;
            e.preventDefault();
            cancel.current?.focus();
          }}
        >
          {question && (
            <>
              <i className="a-ask__grip" aria-hidden="true" />
              <div className="a-ask__who">
                {question.user && <Face user={question.user} size={56} />}
                <div className="min-w-0">
                  <Dialog.Title>{question.title}</Dialog.Title>
                  {question.user && <Rating rating={question.user.rating} />}
                </div>
              </div>
              <Dialog.Description asChild>
                <div className="t-muted break-words">{question.body}</div>
              </Dialog.Description>
              <div className="a-ask__act">
                <button
                  type="button"
                  className={`u-btn ${question.danger ? "a-btn--red" : "u-btn--primary"}`}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await question.run();
                    } finally {
                      setBusy(false);
                      onClose();
                    }
                  }}
                >
                  {question.Icon && <question.Icon aria-hidden="true" />}
                  {busy ? "Working…" : question.yes}
                </button>
                <button
                  ref={cancel}
                  type="button"
                  className="u-btn"
                  disabled={busy}
                  onClick={onClose}
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A length of time in its largest unit: "34 min", "3 h", "2 days". */
export function span(ms: number) {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.round(hours / 24)} days`;
}

/** How long ago something was: "just now", "34 min ago". */
export const ago = (time: string | number) => {
  const ms = Date.now() - new Date(time).getTime();
  return ms < 60_000 ? "just now" : `${span(ms)} ago`;
};

/** "29 Dec, 14:05", in the reader's own time. */
export const at = (time: string | number) =>
  new Date(time).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
