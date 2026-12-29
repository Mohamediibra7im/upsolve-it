"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  Bug,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import UserAvatar from "@/components/shared/UserAvatar";
import BrandIcon from "@/components/shared/BrandIcon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { rankKey, rankName } from "@/utils/rank";
import type { Daily } from "@/hooks/data/useDaily";
import type { User } from "@/types/User";
import { BUGS_URL } from "./publicLinks";
import { ThemeMenuRow } from "./ThemeSwitch";

type Props = {
  user: User;
  pathname: string;
  admin: boolean;
  loading: boolean;
  waiting: number;
  /** The daily streak; undefined while it loads. */
  daily?: Daily;
  syncing: boolean;
  onSync: () => void;
  onLogout: () => void;
};

/**
 * The account menu hangs from its trigger like an opened tab: same surface,
 * same border, no gap. Volt is only an accent inside it. Wide screens only:
 * narrower ones have MobileMenu.
 */
export default function AccountMenu(p: Props) {
  const name = p.user.username ?? p.user.codeforcesHandle;
  const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
  const v = (s: string) => (p.loading ? "…" : s);

  const pages = [
    {
      href: "/dashboard",
      label: "Dashboard",
      icon: <LayoutDashboard />,
      on: p.pathname === "/dashboard",
    },
    {
      href: "/profile",
      label: "Your profile",
      icon: <UserRound />,
      on: p.pathname === "/profile" || p.pathname.startsWith("/profile/"),
    },
    {
      href: "/settings",
      label: "Settings",
      icon: <Settings />,
      on: p.pathname === "/settings",
    },
  ];

  const pageItem = (pg: (typeof pages)[number]) => (
    <DropdownMenuItem key={pg.href} asChild className="u-acct-item">
      <Link href={pg.href} data-state={pg.on ? "checked" : undefined}>
        {pg.icon}
        <span className="flex-1">{pg.label}</span>
      </Link>
    </DropdownMenuItem>
  );

  const codeforces = p.user.codeforcesHandle && (
    <DropdownMenuItem asChild className="u-acct-item">
      <a
        href={`https://codeforces.com/profile/${p.user.codeforcesHandle}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <BrandIcon name="codeforces" />
        <span className="flex-1">Codeforces</span>
        <span className="u-acct-aside max-w-24 truncate normal-case">
          {p.user.codeforcesHandle}
        </span>
        <ArrowUpRight className="u-acct-aside" />
      </a>
    </DropdownMenuItem>
  );

  const adminItem = p.user.role === "admin" && (
    <DropdownMenuItem asChild className="u-acct-item">
      <Link
        href="/admin/dashboard"
        data-state={p.admin ? "checked" : undefined}
      >
        <ShieldCheck />
        <span className="flex-1">Admin</span>
        <span className="u-acct-aside">Staff</span>
      </Link>
    </DropdownMenuItem>
  );

  const syncItem = (
    <DropdownMenuItem
      onSelect={p.onSync}
      disabled={p.syncing}
      className="u-acct-item"
    >
      <RefreshCw className={cn(p.syncing && "animate-spin")} />
      {p.syncing ? "Syncing…" : "Sync profile"}
    </DropdownMenuItem>
  );

  const bugItem = (
    <DropdownMenuItem asChild className="u-acct-item">
      <a href={BUGS_URL} target="_blank" rel="noopener noreferrer">
        <Bug />
        <span className="flex-1">Report a bug</span>
        <ArrowUpRight className="u-acct-aside" />
      </a>
    </DropdownMenuItem>
  );

  const signOut = (
    <DropdownMenuItem onSelect={p.onLogout} className="u-acct-item u-acct-out">
      <LogOut />
      Sign out
    </DropdownMenuItem>
  );

  // Last seven UTC days, oldest first: was a daily problem solved that day?
  const solvedDays = new Set(p.daily?.solvedDays);
  const week = Array.from({ length: 7 }, (_, i) =>
    solvedDays.has(
      new Date(Date.now() - (6 - i) * 86_400_000).toISOString().slice(0, 10),
    ),
  );
  const d = (s: string) => (p.daily ? s : "…");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button aria-label="Open account menu" className="u-acct-trigger">
          <UserAvatar {...p.user} size={30} className="rounded-sm" />
          {/* the name carries the rank: its colour, and its title for the words */}
          <b
            className="u-acct-name block max-w-32 truncate"
            data-rank={rankKey(p.user.rating)}
            title={
              p.user.rating
                ? `${rankName(p.user.rating)} ${p.user.rating}`
                : undefined
            }
          >
            {name}
          </b>
          <svg className="u-acct-caret" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={0} className="u-acct">
        {/* The last seven days, then the list. */}
        <div className="border-b border-line px-3.5 pb-3 pt-3.5">
          <div className="flex items-baseline justify-between">
            <span className="u-acct-lbl">This week</span>
            <span className="font-mono text-xs text-ink-muted">
              {d(`${days(p.daily?.current ?? 0)} streak`)}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-7 gap-1">
            {week.map((done, i) => (
              <i
                key={i}
                className={cn(
                  "h-2 rounded-[1px]",
                  done ? "bg-accent-ink" : "bg-surface-sunk",
                  i === 6 && !done && "outline outline-1 outline-accent-ink",
                )}
              />
            ))}
          </div>
          <div className="mt-2.5 flex justify-between font-mono text-xs">
            <span className="text-ink-faint">
              Today{" "}
              <b className={p.daily?.done ? "text-solved" : "text-accent-ink"}>
                {d(p.daily?.done ? "done" : "0/1")}
              </b>
            </span>
            <Link
              href="/upsolve"
              className="-my-1 rounded-sm border border-line-strong px-2 py-1 uppercase tracking-wider text-ink-muted transition-colors hover:border-accent-ink hover:text-ink"
            >
              <b className="text-ink">{v(String(p.waiting))}</b> in queue
            </Link>
          </div>
        </div>
        <div className="p-1">
          {pages.map((pg) => pageItem(pg))}
          <DropdownMenuSeparator />
          {codeforces}
          {adminItem}
          {syncItem}
          {bugItem}
          <ThemeMenuRow />
          <DropdownMenuSeparator />
          {signOut}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
