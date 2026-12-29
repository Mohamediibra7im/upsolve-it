"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import ClosingCall from "@/components/features/landing/ClosingCall";
import { useUser } from "@/hooks/auth";
import { ownPublicPage } from "@/utils/profileLinks";

/** "Edit profile", shown only to the person whose public page this is. */
export function OwnerEditLink({ path }: { path: string }) {
  const { user } = useUser();
  if (!user || ownPublicPage(user)?.toLowerCase() !== path.toLowerCase())
    return null;
  return (
    <Link href="/settings" className="u-btn u-btn--sm u-btn--ghost">
      <Pencil aria-hidden="true" />
      Edit profile
    </Link>
  );
}

/** The sign-up band, for visitors who are not signed in. */
export function GuestCall({
  title = "Practice with a plan.",
}: {
  title?: ReactNode;
}) {
  const { user, isLoading } = useUser();
  if (isLoading || user) return null;
  return <ClosingCall title={title} />;
}
