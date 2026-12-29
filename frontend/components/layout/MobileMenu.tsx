"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  BarChart3,
  BookOpen,
  Bug,
  CalendarDays,
  CircleHelp,
  History,
  Layers,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Play,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  Tags,
  Timer,
  TrendingUp,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { ADMIN_LINKS } from "@/components/features/admin/areas";
import { openFeedback } from "@/components/features/feedback/openFeedback";
import UserAvatar from "@/components/shared/UserAvatar";
import { cn } from "@/lib/utils";
import { rankKey, rankName } from "@/utils/rank";
import type { User } from "@/types/User";
import Brand from "./Brand";
import ThemeSwitch from "./ThemeSwitch";

type Props = {
  /** Signed out when missing. */
  user?: User | null;
  /** The admin bar holds its links on narrower screens than the others. */
  admin?: boolean;
  /** What the pages are called here: "Pages", "Your training", "Admin". */
  title: string;
  links: { href: string; label: string }[];
  /** The link of the page being shown. */
  current?: string;
  pathname: string;
  /** Problems in the upsolve queue. */
  waiting: number;
  /** Friend requests to answer. */
  requests: number;
  syncing: boolean;
  onSync: () => void;
  onLogout: () => void;
};

/** The tile icon of every page the bar can list. */
const pageIcons: Record<string, LucideIcon> = {
  "/problems": ListChecks,
  "/topics": Tags,
  "/try": Play,
  "/contests": CalendarDays,
  "/modes": Layers,
  "/ladder": TrendingUp,
  "/how-it-works": BookOpen,
  "/faq": CircleHelp,
  "/dashboard": LayoutDashboard,
  "/training": Timer,
  "/upsolve": RotateCcw,
  "/statistics": BarChart3,
  "/training/reviews": History,
  "/friends": Users,
  ...Object.fromEntries(ADMIN_LINKS.map((l) => [l.href, l.Icon])),
};

const accountPages = [
  { href: "/profile", label: "Profile", Icon: UserRound },
  { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/settings", label: "Settings", Icon: Settings },
  { href: "/admin/dashboard", label: "Admin", Icon: ShieldCheck },
];

/** How far the handle must be pulled down, in pixels, to close the sheet. */
const PULL = 48;

/**
 * The one menu of every screen too narrow for the links in the bar. On a phone
 * it is a sheet from the bottom edge with the pages as tiles; from 768px, and
 * on a phone held sideways, it is a drawer from the right edge with the pages
 * as headlines. The markup is the same, .u-mobile in globals.css lays it out.
 * Wider screens have AccountMenu.
 */
export default function MobileMenu(p: Props) {
  const [open, setOpen] = useState(false);
  const pullFrom = useRef(0);
  const close = () => setOpen(false);

  // A page that already has a tile is not said again under the account.
  const account = accountPages.filter(
    ({ href }) =>
      !p.links.some((link) => link.href === href) &&
      (href !== "/admin/dashboard" || p.user?.role === "admin"),
  );

  const count = (href: string) => {
    if (href === "/upsolve" && p.waiting > 0)
      return (
        <span
          className="u-count u-count--quiet"
          aria-label={`${p.waiting} in queue`}
        >
          {p.waiting > 99 ? "99+" : p.waiting}
        </span>
      );
    if (href === "/friends" && p.requests > 0)
      return (
        <span className="u-count" aria-label={`${p.requests} friend requests`}>
          {p.requests > 9 ? "9+" : p.requests}
        </span>
      );
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          aria-label="Open navigation"
          className={cn(
            "u-btn u-btn--icon",
            p.admin ? "lg:hidden" : "xl:hidden",
          )}
        >
          <Menu />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background/70 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content aria-describedby={undefined} className="u-mobile">
          <Dialog.Title className="sr-only">Menu</Dialog.Title>
          <button
            type="button"
            aria-label="Close menu"
            className="u-mobile__grip"
            onClick={close}
            onTouchStart={(e) => {
              pullFrom.current = e.touches[0].clientY;
            }}
            onTouchEnd={(e) => {
              if (e.changedTouches[0].clientY - pullFrom.current > PULL)
                close();
            }}
          >
            {/* a handle on the sheet, a cross on the drawer */}
            <X aria-hidden="true" />
          </button>

          <nav
            aria-label={p.title}
            className="u-mobile__tiles"
            data-count={p.links.length}
          >
            {p.links.map(({ href, label }, i) => {
              const Icon = pageIcons[href];
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={close}
                  aria-current={p.current === href ? "page" : undefined}
                  style={{ "--i": i } as React.CSSProperties}
                >
                  {Icon && <Icon aria-hidden="true" />}
                  {label}
                  {count(href)}
                </Link>
              );
            })}
          </nav>

          {p.user ? (
            <>
              <div className="u-mobile__who">
                <UserAvatar {...p.user} size={36} />
                <span className="min-w-0 leading-5">
                  <b
                    className="u-acct-name block truncate"
                    data-rank={rankKey(p.user.rating)}
                  >
                    {p.user.username ?? p.user.codeforcesHandle}
                  </b>
                  <span className="t-sm block truncate text-ink-muted">
                    {rankName(p.user.rating)}
                  </span>
                </span>
              </div>
              <nav aria-label="Account" className="u-mobile__chips">
                {account.map(({ href, label, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={close}
                    className="u-mobile__item"
                    aria-current={
                      p.pathname === href || p.pathname.startsWith(`${href}/`)
                        ? "page"
                        : undefined
                    }
                  >
                    <Icon aria-hidden="true" />
                    {label}
                  </Link>
                ))}
                <button
                  type="button"
                  className="u-mobile__item"
                  disabled={p.syncing}
                  onClick={() => {
                    close();
                    p.onSync();
                  }}
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={cn(p.syncing && "animate-spin")}
                  />
                  {p.syncing ? "Syncing…" : "Sync profile"}
                </button>
                <button
                  type="button"
                  className="u-mobile__item"
                  onClick={() => {
                    close();
                    openFeedback();
                  }}
                >
                  <Bug aria-hidden="true" />
                  Report a bug
                </button>
                <ThemeSwitch />
              </nav>
              <button
                type="button"
                className="u-mobile__item u-mobile__out"
                onClick={() => {
                  close();
                  p.onLogout();
                }}
              >
                <LogOut aria-hidden="true" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <div className="u-mobile__who u-mobile__who--guest">
                <Brand />
              </div>
              <div className="u-mobile__in">
                <Link href="/login" onClick={close} className="u-btn !h-11">
                  Log in
                </Link>
                <Link
                  href="/signup"
                  onClick={close}
                  className="u-btn u-btn--primary !h-11"
                >
                  Get started
                </Link>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
