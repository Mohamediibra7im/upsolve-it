"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import ClientOnly from "@/components/shared/ClientOnly";
import { useToast } from "@/components/providers/Toast";
import { useUser } from "@/hooks/auth";
import { useUpsolveWaiting } from "@/hooks/data";
import useDaily from "@/hooks/data/useDaily";
import { useFriendRequests } from "@/hooks/social";
import { ADMIN_LINKS, areaHref } from "@/components/features/admin/areas";
import { cn } from "@/lib/utils";
import AccountMenu from "./AccountMenu";
import DailyStreak from "./DailyStreak";
import Brand from "./Brand";
import MobileMenu from "./MobileMenu";
import ReplyBell from "./ReplyBell";
import { visitorLinks } from "./publicLinks";

/** The same on every page, public ones too: the bar never swaps under a member. */
const memberLinks = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/training", label: "Training" },
  { href: "/upsolve", label: "Upsolve" },
  { href: "/problems", label: "Problems" },
  { href: "/contests", label: "Contests" },
  { href: "/statistics", label: "Statistics" },
  { href: "/training/reviews", label: "Reviews" },
  { href: "/friends", label: "Friends" },
];

/** The longest matching link wins, so /training/reviews marks Reviews, not Training. */
function activeHref(pathname: string, links: { href: string }[]) {
  return links
    .filter((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

/** One bar for every surface: public pages, the app and the admin. Never a sidebar. */
export default function NavBar({ admin = false }: { admin?: boolean }) {
  const pathname = usePathname() ?? "";
  const [isSyncing, setIsSyncing] = useState(false);
  const { user, isLoading, logout, syncProfile } = useUser();
  const { toast } = useToast();
  const { incoming } = useFriendRequests(!!user);
  const requests = incoming.length;
  // Where the member stands today, shown in the account menu.
  const { waiting, isLoading: queueLoading } = useUpsolveWaiting();
  const { daily } = useDaily();

  const links = admin ? ADMIN_LINKS : user ? memberLinks : visitorLinks;
  const current = admin ? areaHref(pathname) : activeHref(pathname, links);
  // five short links fit a narrower bar than a member's eight
  const wide = admin ? "hidden lg:flex" : "hidden xl:flex";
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
      <header className="sticky top-0 z-50">
        <div className="u-nav">
          <Link href="/" aria-label="Upsolve It home" className="shrink-0">
            <Brand />
          </Link>
          {admin && <span className="u-nav__zone">Admin</span>}

          <nav
            aria-label="Main navigation"
            className={cn(
              "u-nav__links",
              wide,
              // until it is known who this is, a member must not see a
              // visitor's links
              !admin && isLoading && "invisible",
            )}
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
              {user && !admin && <DailyStreak />}
              {user && !admin && <ReplyBell />}
              {user ? (
                <div className={wide}>
                  <AccountMenu
                    user={user}
                    pathname={pathname}
                    admin={admin}
                    loading={queueLoading}
                    waiting={waiting}
                    daily={daily}
                    syncing={isSyncing}
                    onSync={sync}
                    onLogout={() => logout()}
                  />
                </div>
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

            <MobileMenu
              user={user}
              admin={admin}
              title={admin ? "Admin" : user ? "Your training" : "Pages"}
              links={links}
              current={current}
              pathname={pathname}
              waiting={waiting}
              requests={requests}
              syncing={isSyncing}
              onSync={sync}
              onLogout={() => logout()}
            />
          </div>
        </div>
      </header>
    </>
  );
}
