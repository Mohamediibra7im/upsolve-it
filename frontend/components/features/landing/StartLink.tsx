"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useUser } from "@/hooks/auth";
import { cn } from "@/lib/utils";

/** The main action of a public page: `children` leads a visitor to sign-up,
 *  a signed-in member gets a new session instead. */
export default function StartLink({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { user } = useUser();
  return (
    <Link
      href={user ? "/training" : "/signup"}
      className={cn("u-btn u-btn--primary", className)}
    >
      {user ? "Start a session" : children} <ArrowUpRight aria-hidden="true" />
    </Link>
  );
}

/** What only a visitor needs, such as "Log in". Until it is known who is
 *  looking it keeps its place but stays unseen, so a member never sees it. */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user, isLoading } = useUser();
  if (user) return null;
  return (
    <div className={cn("contents", isLoading && "invisible")}>{children}</div>
  );
}
