"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRight,
  ChevronDown,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import ClientOnly from "@/components/shared/ClientOnly";
import UserAvatar from "@/components/shared/UserAvatar";
import { Rank } from "@/components/ui/kit";
import { useToast } from "@/components/providers/Toast";
import { dailyGoal } from "@/components/features/dashboard/dailyGoal";
import { useUser } from "@/hooks/auth";
import { useUpsolvedProblems } from "@/hooks/data";
import { useFriendRequests } from "@/hooks/social";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { SITE_URL } from "@/lib/seo";
import Brand from "./Brand";
import { guestLinks } from "./publicLinks";

const memberLinks = [
  { href: "/dashboard", label: "Overview" },
  { href: "/training", label: "Training" },
  { href: "/upsolve", label: "Upsolve" },
  { href: "/statistics", label: "Statistics" },
  { href: "/training/reviews", label: "Reviews" },
  { href: "/friends", label: "Friends" },
];
const adminLinks = [
  { href: "/admin/dashboard", label: "Admin overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/announcements", label: "Announcements" },
  { href: "/admin/logs", label: "Logs" },
];

const REPO = "https://github.com/Mohamediibra7im/upsolve-it";

/** The longest matching link wins, so /training/reviews marks Reviews, not Training. */
function activeHref(pathname: string, links: { href: string }[]) {
  return links
    .filter((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

/** One bar for every surface: public pages, the app and the admin. Never a sidebar. */
export default function NavBar({
  admin = false,
  app = false,
}: {
  admin?: boolean;
  /** Inside the app. On public pages a signed-in visitor keeps the public
   *  links and gets their account menu plus a way back to the dashboard. */
  app?: boolean;
}) {
  const pathname = usePathname() ?? "";
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const { user, logout, syncProfile } = useUser();
  const { toast } = useToast();
  const { incoming } = useFriendRequests(!!user);
  const requests = incoming.length;
  // The strip above the bar: where the member stands today, on every page.
  const { upsolvedProblems, isLoading: queueLoading } = useUpsolvedProblems();
  const waiting = upsolvedProblems.filter((p) => !p.solvedTime).length;
  const goal = dailyGoal(upsolvedProblems.map((p) => p.solvedTime));

  const links = admin ? adminLinks : app && user ? memberLinks : guestLinks;
  const current = activeHref(pathname, links);
  const count = requests > 0 && (
    <span className="u-count" aria-label={`${requests} friend requests`}>
      {requests > 9 ? "9+" : requests}
    </span>
  );

  const sync = async () => {
    setIsSyncing(true);
    const res = await syncProfile();
    setIsSyncing(false);
    toast(
      res.success
        ? { title: "Profile synced with Codeforces.", variant: "success" }
        : {
            title: "Sync failed.",
            description: "Codeforces did not answer. Try again in a minute.",
            variant: "destructive",
          },
    );
  };

  return (
    <>
      {/* The upper deck scrolls away; the bar under it stays. */}
      <div className="u-navtop">
        <ClientOnly>
          {user ? (
            <>
              <div>
                <Link href="/upsolve">
                  <i className="u-navtop__dot" aria-hidden="true" />
                  Queue
                  <b>{queueLoading ? "…" : `${waiting} waiting`}</b>
                </Link>
                <span>
                  Streak
                  <b>
                    {queueLoading
                      ? "…"
                      : `${goal.streak} ${goal.streak === 1 ? "day" : "days"}`}
                  </b>
                </span>
                <span>
                  Today
                  <b>{queueLoading ? "…" : `${goal.done ? 1 : 0} / 1`}</b>
                </span>
              </div>
              <div>
                <button onClick={sync} disabled={isSyncing}>
                  <RefreshCw
                    className={cn(isSyncing && "animate-spin")}
                    aria-hidden="true"
                  />
                  {isSyncing ? "Syncing…" : "Sync profile"}
                </button>
                <Link href="/settings">Settings</Link>
              </div>
            </>
          ) : (
            <>
              <div>
                <span>
                  <i className="u-navtop__dot" aria-hidden="true" />
                  Works with <b>Codeforces</b> + <b>AtCoder</b>
                </span>
                <span>Free to use</span>
                <span className="max-lg:hidden">110 ladder levels</span>
              </div>
              <div>
                <Link href="/about">About</Link>
                <Link href="/contact">Contact</Link>
                <a href={REPO} target="_blank" rel="noopener noreferrer">
                  GitHub <ArrowUpRight aria-hidden="true" />
                </a>
              </div>
            </>
          )}
        </ClientOnly>
      </div>
      <header className="sticky top-0 z-50">
        <div className="u-nav">
          <Link href="/" aria-label="Upsolve It home" className="shrink-0">
            <Brand />
          </Link>

          <nav
            aria-label="Main navigation"
            className="u-nav__links hidden xl:flex"
          >
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current === link.href ? "page" : undefined}
              >
                {link.label}
                {link.href === "/friends" && count}
              </Link>
            ))}
          </nav>

          <div className="u-nav__end">
            <ClientOnly>
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      aria-label="Open account menu"
                      className="group flex items-center gap-2.5 rounded-md border border-transparent px-2 py-1 text-left transition-colors hover:border-line-strong hover:bg-surface data-[state=open]:border-primary/70 data-[state=open]:bg-surface"
                    >
                      <UserAvatar {...user} size={32} />
                      <span className="hidden text-[13px] leading-4 md:block">
                        <b className="block max-w-32 truncate">
                          {user.username ?? user.codeforcesHandle}
                        </b>
                        <Rank rating={user.rating} showRating />
                      </span>
                      <ChevronDown className="size-4 text-ink-muted transition-transform duration-150 group-data-[state=open]:rotate-180 group-data-[state=open]:text-accent-ink" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={10}
                    className="w-64 p-1.5"
                  >
                    <DropdownMenuLabel className="pb-2 font-sans text-sm font-normal normal-case tracking-normal text-ink md:hidden">
                      <b className="block truncate">
                        {user.username ?? user.codeforcesHandle}
                      </b>
                      <Rank
                        rating={user.rating}
                        showRating
                        className="t-sm"
                      />
                    </DropdownMenuLabel>

                    <div className="mb-1 grid grid-cols-2 gap-1 rounded-md border border-line bg-ground p-1">
                      <DropdownMenuItem
                        asChild
                        className="flex-col items-start gap-0.5 rounded-sm px-2.5 py-1.5"
                      >
                        <Link href="/upsolve">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-ink-faint">
                            Queue
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5 font-mono text-xs font-semibold text-ink">
                            <i
                              className="size-1.5 rounded-full bg-primary"
                              aria-hidden="true"
                            />
                            {queueLoading ? "…" : `${waiting} waiting`}
                          </span>
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        asChild
                        className="flex-col items-start gap-0.5 rounded-sm border-l border-line px-2.5 py-1.5"
                      >
                        <Link href="/dashboard">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-ink-faint">
                            Streak
                          </span>
                          <span className="mt-0.5 font-mono text-xs font-semibold text-accent-ink">
                            {queueLoading
                              ? "…"
                              : `${goal.streak} ${goal.streak === 1 ? "day" : "days"} · ${goal.done ? 1 : 0}/1`}
                          </span>
                        </Link>
                      </DropdownMenuItem>
                    </div>

                    <DropdownMenuItem asChild>
                      <Link
                        href="/dashboard"
                        data-state={
                          pathname === "/dashboard" ? "checked" : undefined
                        }
                      >
                        <LayoutDashboard />
                        <span className="flex-1">Dashboard</span>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-faint">
                          App
                        </span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link
                        href="/profile"
                        data-state={
                          pathname === "/profile" ||
                          pathname.startsWith("/profile/")
                            ? "checked"
                            : undefined
                        }
                      >
                        <UserRound />
                        <span className="flex-1">Your profile</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link
                        href="/settings"
                        data-state={
                          pathname === "/settings" ? "checked" : undefined
                        }
                      >
                        <Settings />
                        <span className="flex-1">Settings</span>
                      </Link>
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />

                    {user.codeforcesHandle && (
                      <DropdownMenuItem asChild>
                        <a
                          href={`https://codeforces.com/profile/${user.codeforcesHandle}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink />
                          <span className="flex-1">Codeforces</span>
                          <span className="max-w-28 truncate font-mono text-xs text-ink-faint">
                            {user.codeforcesHandle} ↗
                          </span>
                        </a>
                      </DropdownMenuItem>
                    )}
                    {user.role === "admin" && (
                      <DropdownMenuItem asChild>
                        <Link
                          href="/admin/dashboard"
                          data-state={admin ? "checked" : undefined}
                        >
                          <ShieldCheck />
                          <span className="flex-1">Admin</span>
                          <span className="rounded-sm bg-surface-sunk px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                            Staff
                          </span>
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      onSelect={sync}
                      disabled={isSyncing}
                      className="md:hidden"
                    >
                      <RefreshCw />
                      Sync profile
                    </DropdownMenuItem>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem
                      onSelect={() => logout()}
                      className="text-failed focus:text-failed"
                    >
                      <LogOut />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="u-btn u-btn--ghost hidden sm:inline-flex"
                  >
                    Log in
                  </Link>
                  <Link href="/signup" className="u-btn u-btn--primary">
                    Get started <ArrowUpRight className="max-sm:hidden" />
                  </Link>
                </>
              )}
            </ClientOnly>

            <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
              <SheetTrigger asChild>
                <button
                  aria-label="Open navigation"
                  className="u-btn u-btn--icon xl:hidden"
                >
                  <Menu />
                </button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="flex h-dvh w-full flex-col gap-0 border-line bg-ground p-0 sm:w-[380px]"
              >
                <SheetHeader className="h-16 shrink-0 justify-center space-y-0 border-b border-line px-5 text-left">
                  <SheetTitle className="sr-only">Menu</SheetTitle>
                  <SheetDescription className="sr-only">
                    Navigate Upsolve It and manage your account.
                  </SheetDescription>
                  <Brand />
                </SheetHeader>

                <div className="flex-1 overflow-y-auto">
                  {user && (
                    <Link
                      href="/profile"
                      onClick={() => setIsMenuOpen(false)}
                      className="flex items-center gap-3 border-b border-line bg-surface px-5 py-4"
                    >
                      <UserAvatar {...user} size={40} />
                      <span className="min-w-0 flex-1 leading-5">
                        <b className="block truncate">
                          {user.username ?? user.codeforcesHandle}
                        </b>
                        <Rank
                          rating={user.rating}
                          showRating
                          className="t-sm"
                        />
                      </span>
                      <span className="t-eyebrow">Profile</span>
                    </Link>
                  )}

                  <p className="t-eyebrow px-5 pb-2 pt-6">
                    {admin
                      ? "Admin"
                      : app && user
                        ? "Your training"
                        : "Explore"}
                  </p>
                  <nav aria-label="Mobile navigation">
                    {links.map((link, i) => {
                      const active = current === link.href;
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          aria-current={active ? "page" : undefined}
                          onClick={() => setIsMenuOpen(false)}
                          className={cn(
                            "flex items-center gap-4 border-b border-line px-5 py-3 first:border-t",
                            active ? "bg-surface text-ink" : "text-ink-muted",
                          )}
                        >
                          <span
                            className={cn(
                              "t-num grid size-8 shrink-0 place-items-center rounded-sm text-xs font-semibold",
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-surface-sunk",
                            )}
                          >
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <span className="t-h2 min-w-0 flex-1 truncate">
                            {link.label}
                          </span>
                          {link.href === "/friends" && count}
                          <ArrowUpRight
                            className="size-4 shrink-0 text-ink-faint"
                            aria-hidden="true"
                          />
                        </Link>
                      );
                    })}
                  </nav>
                </div>

                <div className="grid shrink-0 gap-3 border-t border-line p-5">
                  <div className="grid grid-cols-2 gap-2">
                    {!user ? (
                      <>
                        <Link
                          href="/login"
                          onClick={() => setIsMenuOpen(false)}
                          className="u-btn"
                        >
                          Log in
                        </Link>
                        <Link
                          href="/signup"
                          onClick={() => setIsMenuOpen(false)}
                          className="u-btn u-btn--primary"
                        >
                          Get started
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link
                          href="/settings"
                          onClick={() => setIsMenuOpen(false)}
                          className="u-btn"
                        >
                          <Settings />
                          Settings
                        </Link>
                        {app || admin ? (
                          <button
                            onClick={sync}
                            disabled={isSyncing}
                            className="u-btn"
                          >
                            <RefreshCw
                              className={cn(isSyncing && "animate-spin")}
                            />
                            {isSyncing ? "Syncing…" : "Sync profile"}
                          </button>
                        ) : (
                          <Link
                            href="/dashboard"
                            onClick={() => setIsMenuOpen(false)}
                            className="u-btn u-btn--primary"
                          >
                            <LayoutDashboard />
                            Dashboard
                          </Link>
                        )}
                      </>
                    )}
                  </div>
                  <p className="t-eyebrow text-center">
                    {new URL(SITE_URL).hostname}
                  </p>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
    </>
  );
}
