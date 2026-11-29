"use client";

import { useState, type ReactNode } from "react";
import {
  Download,
  Lock,
  LockOpen,
  LogOut,
  MoreHorizontal,
  RefreshCw,
  ShieldMinus,
  ShieldPlus,
  Trash2,
} from "lucide-react";
import UserAvatar from "@/components/shared/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Rank } from "@/components/ui/kit";
import { cn } from "@/lib/utils";
import type { User } from "@/types/User";
import { nameOf } from "./DeleteUserDialog";
import { ago } from "./csv";
import Presence from "@/components/shared/Presence";

export type UsersLayoutProps = {
  /** This page of the matching users. */
  users: User[];
  meId?: string;
  busyId: string | null;
  toolbar: ReactNode;
  segments: ReactNode;
  pager: ReactNode;
  range: ReactNode;
  onStats: (id: string) => void;
  onRole: (user: User, role: "admin" | "user") => void;
  onLock: (user: User) => void;
  onDelete: (user: User) => void;
  onSync: (ids: string[]) => Promise<void>;
  onSignOut: (user: User) => void;
  /** Locks or unlocks every chosen account that is not an admin. */
  onBulkLock: (users: User[], lock: boolean) => Promise<void>;
  onExport: (users: User[]) => void;
};

const joinedOn = (createdAt?: string) =>
  createdAt
    ? new Date(createdAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "–";

function Badges({ user, meId }: { user: User; meId?: string }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {user.role === "admin" && <Badge variant="accent">Admin</Badge>}
      {user._id === meId && <Badge variant="line">You</Badge>}
      {user.locked && (
        <Badge variant="failed">
          <Lock />
          Locked
        </Badge>
      )}
      {user.codeforcesHandle && !user.isVerified && (
        <Badge variant="pending">Unverified</Badge>
      )}
    </span>
  );
}

/** Who a row is: avatar, name, rank. */
function Who({ user, size = 32 }: { user: User; size?: number }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <UserAvatar {...user} size={size} />
      <span className="min-w-0">
        <b className="block truncate">{nameOf(user)}</b>
        <span className="t-sm flex flex-wrap items-center gap-x-3">
          <Rank rating={user.rating} showRating />
          {user.email && <span className="t-muted truncate">{user.email}</span>}
        </span>
      </span>
    </span>
  );
}

/** Everything an admin can do to one account, in one menu. Own row and other admins get less. */
function ActionsMenu({ user, p }: { user: User; p: UsersLayoutProps }) {
  const isAdmin = user.role === "admin";
  const isMe = user._id === p.meId;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="outline"
          className="u-btn--sm"
          disabled={!!p.busyId}
          aria-label={`Actions for ${nameOf(user)}`}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => p.onStats(user._id)}>
          View stats
        </DropdownMenuItem>
        {user.codeforcesHandle && (
          <DropdownMenuItem onSelect={() => void p.onSync([user._id])}>
            <RefreshCw /> Sync rating
          </DropdownMenuItem>
        )}
        {!isMe && (
          <DropdownMenuItem
            onSelect={() => p.onRole(user, isAdmin ? "user" : "admin")}
          >
            {isAdmin ? <ShieldMinus /> : <ShieldPlus />}
            {isAdmin ? "Remove admin" : "Make admin"}
          </DropdownMenuItem>
        )}
        {!isMe && (
          <DropdownMenuItem onSelect={() => p.onSignOut(user)}>
            <LogOut /> Sign out everywhere
          </DropdownMenuItem>
        )}
        {!isAdmin && (
          <>
            <DropdownMenuItem onSelect={() => p.onLock(user)}>
              {user.locked ? <LockOpen /> : <Lock />}
              {user.locked ? "Unlock" : "Lock"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-failed"
              onSelect={() => p.onDelete(user)}
            >
              <Trash2 /> Delete account
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Segment tabs, a dense table, select rows, one menu per row. */
export function ConsoleLayout(p: UsersLayoutProps) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const pageIds = p.users.map((u) => u._id);
  const allPicked = pageIds.length > 0 && pageIds.every((id) => picked.has(id));
  const chosen = p.users.filter((u) => picked.has(u._id));
  const clear = () => setPicked(new Set());
  const toggle = (id: string) =>
    setPicked((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section className="grid gap-0">
      <div className="mb-4">{p.segments}</div>
      <div className="flex flex-wrap items-center gap-3 border-y border-line py-3">
        {p.toolbar}
        <span className="ml-auto">{p.range}</span>
      </div>
      {picked.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-surface-sunk px-3 py-2">
          <b className="t-num">{picked.size} selected</b>
          <Button
            size="sm"
            disabled={!!p.busyId}
            onClick={() => void p.onSync(chosen.map((u) => u._id)).then(clear)}
          >
            <RefreshCw /> Sync
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!!p.busyId}
            onClick={() => void p.onBulkLock(chosen, true).then(clear)}
          >
            <Lock /> Lock
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!!p.busyId}
            onClick={() => void p.onBulkLock(chosen, false).then(clear)}
          >
            <LockOpen /> Unlock
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => p.onExport(chosen)}
          >
            <Download /> Export CSV
          </Button>
          <Button size="sm" variant="ghost" onClick={clear}>
            Clear
          </Button>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="u-table">
          <thead>
            <tr>
              <th className="w-10">
                <input
                  type="checkbox"
                  aria-label="Select every user on this page"
                  checked={allPicked}
                  onChange={() =>
                    setPicked(allPicked ? new Set() : new Set(pageIds))
                  }
                />
              </th>
              <th>User</th>
              <th>Status</th>
              <th>Last seen</th>
              <th>Last login</th>
              <th>Last session</th>
              <th>Joined</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {p.users.map((user) => (
              <tr
                key={user._id}
                className={cn(picked.has(user._id) && "bg-surface-sunk")}
              >
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${nameOf(user)}`}
                    checked={picked.has(user._id)}
                    onChange={() => toggle(user._id)}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="text-left hover:underline"
                    onClick={() => p.onStats(user._id)}
                  >
                    <Who user={user} />
                  </button>
                </td>
                <td>
                  <Badges user={user} meId={p.meId} />
                </td>
                <td>
                  {user.online || user.lastSeenAt ? (
                    <Presence {...user} />
                  ) : (
                    <span className="text-ink-muted">Never</span>
                  )}
                </td>
                <td className="whitespace-nowrap text-ink-muted">
                  {ago(user.lastLoginAt)}
                </td>
                <td className="whitespace-nowrap text-ink-muted">
                  {ago(user.lastSessionAt)}
                </td>
                <td className="t-num whitespace-nowrap text-ink-muted">
                  {joinedOn(user.createdAt)}
                </td>
                <td className="text-right">
                  <ActionsMenu user={user} p={p} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {p.pager}
    </section>
  );
}
