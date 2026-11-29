"use client";

import { useEffect, useState } from "react";
import { Lock, Trash2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import UserAvatar from "@/components/shared/UserAvatar";
import { Button } from "@/components/ui/button";
import { Rank } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import type { User } from "@/types/User";

/** What an account is known by: its Codeforces handle, or its own username. */
export const nameOf = (user: User) =>
  user.codeforcesHandle || user.username || "Unknown user";

/**
 * A name as it is compared: no letter case, no spaces, no invisible characters
 * (zero-width, direction marks). A stored name carrying a stray one looks
 * right on screen and could otherwise never be typed.
 */
export const sameName = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[\s­​-‏‪-‮⁠-⁤﻿]/g, "")
    .toLowerCase();

const GOES = ["Training sessions", "Upsolve queue", "Statistics", "Friends"];

/**
 * Deleting an account cannot be undone, so the button stays locked until the
 * account's name has been typed.
 */
export function DeleteUserDialog({
  user,
  isDeleting,
  onClose,
  onConfirm,
}: Readonly<{
  user: User | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}>) {
  const [typed, setTyped] = useState("");
  useEffect(() => setTyped(""), [user]);

  const name = user ? nameOf(user) : "";
  const want = sameName(name);
  const got = sameName(typed);
  const matches = got === want;
  /** Still a beginning of the name: nothing typed so far is wrong. */
  const onTrack = want.startsWith(got);

  let progress = "That is not the name";
  if (matches) progress = "Name matches";
  else if (onTrack) progress = `${got.length} of ${want.length} characters`;

  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="gap-0 overflow-x-hidden p-0 sm:max-w-md">
        {user && (
          <form
            className="min-w-0"
            onSubmit={(e) => {
              e.preventDefault();
              if (matches && !isDeleting) onConfirm();
            }}
          >
            {/* the name is the headline, on a red block */}
            <div className="flex items-center gap-4 bg-failed-soft px-6 py-6 pr-12">
              <UserAvatar {...user} size={64} />
              <div className="min-w-0">
                <p className="t-eyebrow text-failed">No undo</p>
                <DialogTitle className="t-h1 truncate">
                  Delete <span className="normal-case">{name}</span>?
                </DialogTitle>
                <Rank rating={user.rating} showRating className="t-sm" />
              </div>
            </div>

            <div className="grid gap-4 p-6">
              <DialogDescription className="t-muted">
                The account goes, and everything in it goes with it:
              </DialogDescription>
              <ul className="grid grid-cols-2 border-t border-line">
                {GOES.map((what) => (
                  <li
                    key={what}
                    className="t-sm flex items-center gap-2 border-b border-line py-2 text-ink"
                  >
                    <X
                      className="size-3.5 flex-none text-failed"
                      aria-hidden="true"
                    />
                    {what}
                  </li>
                ))}
              </ul>

              <div className="u-field">
                <label htmlFor="delete-user-name">
                  Type <b className="t-num">{name}</b> to confirm
                </label>
                <input
                  id="delete-user-name"
                  className="u-input"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={name}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={!onTrack}
                />
                {/* says why the button is still locked */}
                <p
                  className={cn(
                    "t-sm t-num",
                    onTrack ? "text-ink-muted" : "text-failed",
                  )}
                  aria-live="polite"
                >
                  {progress}
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <Button
                  type="button"
                  variant="outline"
                  className="sm:flex-1"
                  onClick={onClose}
                >
                  Keep account
                </Button>
                {/* locked: a grey outline with a padlock. unlocked: solid red */}
                <Button
                  type="submit"
                  variant="outline"
                  disabled={!matches || isDeleting}
                  className={cn(
                    "sm:flex-1",
                    matches &&
                      "border-failed bg-failed text-ground hover:border-ink hover:bg-ink",
                  )}
                >
                  {matches ? <Trash2 /> : <Lock />}
                  {isDeleting ? "Deleting…" : "Delete account"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
