"use client";

import { useState } from "react";
import { Lock, LockOpen, LogOut, ShieldCheck, ShieldOff } from "lucide-react";
import { useUser } from "@/hooks/auth";
import { useAct } from "@/hooks/admin/useAdmin";
import { apiClient } from "@/lib/apiClient";
import { DeleteUserDialog } from "./DeleteUserDialog";
import { Ask, nameOf, type Person, type Question } from "./parts";

type Target = Person & { role?: string; locked?: boolean };
const BASE = "/api/admin/users";

/**
 * What an admin can do to an account, the same on every page that lists one.
 * Whatever takes something away from a person asks first. `after` reads the
 * page again. Put `dialogs` on the page once.
 */
export function usePersonActions(after: () => unknown) {
  const { user: me } = useUser();
  const { busy, act } = useAct();
  const [question, setQuestion] = useState<Question | null>(null);
  const [deleting, setDeleting] = useState<Target | null>(null);

  /** Runs one change, then reads the page again. */
  const run = async (...args: Parameters<typeof act>) => {
    const worked = await act(...args);
    if (worked) await after();
    return worked;
  };

  return {
    busy,
    run,
    ask: setQuestion,
    /** An admin's own account, and any admin's, is safe from these. */
    canLock: (u: Target) => u._id !== me?._id && u.role !== "admin",
    isMe: (u: Target) => u._id === me?._id,

    lock: (u: Target) =>
      setQuestion({
        title: `Lock ${nameOf(u)}?`,
        user: u,
        body: "They are signed out on every device and cannot log in until you unlock them. Their training stays saved.",
        yes: "Lock account",
        Icon: Lock,
        danger: true,
        run: () =>
          run(
            u._id,
            () => apiClient.patch(`${BASE}/${u._id}/lock`),
            `${nameOf(u)} is locked.`,
            "The account was not locked.",
          ),
      }),
    unlock: (u: Target) =>
      setQuestion({
        title: `Unlock ${nameOf(u)}?`,
        user: u,
        body: "They can log in again right away.",
        yes: "Unlock account",
        Icon: LockOpen,
        run: () =>
          run(
            u._id,
            () => apiClient.patch(`${BASE}/${u._id}/unlock`),
            `${nameOf(u)} can log in again.`,
            "The account was not unlocked.",
          ),
      }),
    signOut: (u: Target) =>
      setQuestion({
        title: `Sign ${nameOf(u)} out everywhere?`,
        user: u,
        body: "Every device they are logged in on asks for the password again. A session they are in stays saved.",
        yes: "Sign out",
        Icon: LogOut,
        danger: true,
        run: () =>
          run(
            u._id,
            () => apiClient.post(`${BASE}/${u._id}/sign-out`),
            `${nameOf(u)} is signed out on every device.`,
            "They were not signed out.",
          ),
      }),
    changeRole: (u: Target) => {
      const promote = u.role !== "admin";
      setQuestion({
        title: promote
          ? `Make ${nameOf(u)} an admin?`
          : `Remove ${nameOf(u)} as an admin?`,
        user: u,
        body: promote
          ? "They can open every page of this area: read everyone's email, lock and delete accounts, and write to every visitor."
          : "They lose this area right away. Their account and training stay as they are.",
        yes: promote ? "Make admin" : "Remove admin",
        Icon: promote ? ShieldCheck : ShieldOff,
        danger: !promote,
        run: () =>
          run(
            u._id,
            () =>
              apiClient.patch(BASE, {
                userId: u._id,
                role: promote ? "admin" : "user",
              }),
            promote
              ? `${nameOf(u)} is an admin now.`
              : `${nameOf(u)} is no longer an admin.`,
            "The role did not change.",
          ),
      });
    },
    sendEmail: (u: Target) =>
      run(
        u._id,
        () => apiClient.post(`${BASE}/${u._id}/resend-email`),
        `A new confirmation email is on its way to ${nameOf(u)}.`,
        "The email was not sent.",
      ),
    updateRating: (u: Target) =>
      run(
        u._id,
        () => apiClient.post(`${BASE}/${u._id}/sync`),
        `The rating of ${nameOf(u)} is up to date.`,
        "The rating was not updated.",
      ),
    remove: setDeleting,

    dialogs: (gone?: () => void) => (
      <>
        <Ask question={question} onClose={() => setQuestion(null)} />
        <DeleteUserDialog
          user={deleting}
          isDeleting={busy === deleting?._id && !!busy}
          onClose={() => !busy && setDeleting(null)}
          onConfirm={async () => {
            const worked = await act(
              deleting!._id,
              () => apiClient.delete(`${BASE}/${deleting!._id}`),
              `The account of ${nameOf(deleting)} is gone.`,
              "The account was not deleted.",
            );
            if (!worked) return;
            setDeleting(null);
            if (gone) gone();
            else await after();
          }}
        />
      </>
    ),
  };
}

export type PersonActions = ReturnType<typeof usePersonActions>;
