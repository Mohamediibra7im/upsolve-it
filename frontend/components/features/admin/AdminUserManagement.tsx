"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHead } from "@/components/ui/kit";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/providers/Toast";
import { useUser } from "@/hooks/auth";
import { UserProfileDialog } from "@/components/features/profile";
import {
  useAdminUsers,
  updateUserRole,
  deleteUser,
  setUserLocked,
  signOutUser,
  syncBatchUserRatings,
} from "@/hooks/admin/useAdminUsers";
import { cn } from "@/lib/utils";
import { RANKS, rankName } from "@/utils/rank";
import { AdminPager } from "./AdminPager";
import { AdminState, AdminRetry } from "./AdminState";
import {
  RoleConfirmationDialog,
  type RoleChange,
} from "./RoleConfirmationDialog";
import { ConsoleLayout, type UsersLayoutProps } from "./UsersConsole";
import { DeleteUserDialog, nameOf } from "./DeleteUserDialog";
import { downloadCsv } from "./csv";
import type { User } from "@/types/User";

const SORTS = {
  newest: "Newest first",
  oldest: "Oldest first",
  "handle-asc": "Name A to Z",
  "handle-desc": "Name Z to A",
  "login-recent": "Last login",
} as const;
type Sort = keyof typeof SORTS;

const joined = (createdAt?: string) => Date.parse(createdAt ?? "") || 0;
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Quick slices of the whole list, each with its count. */
const SEGMENTS: [string, string, (u: User) => boolean][] = [
  ["all", "All", () => true],
  ["admins", "Admins", (u) => u.role === "admin"],
  ["locked", "Locked", (u) => !!u.locked],
  ["unverified", "Unverified", (u) => !!u.codeforcesHandle && !u.isVerified],
  ["new", "New this week", (u) => Date.now() - joined(u.createdAt) < WEEK],
];

export default function AdminUserManagement() {
  const [searchTerm, setSearchTerm] = useState("");
  // the logs link here with ?q=name (read once; no Suspense needed)
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q");
    if (q) setSearchTerm(q);
  }, []);
  const [sort, setSort] = useState<Sort>("newest");
  const [rankFilter, setRankFilter] = useState("all");
  const [segment, setSegment] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [updating, setUpdating] = useState<string | null>(null);
  const [roleChange, setRoleChange] = useState<RoleChange | null>(null);
  const [statsUserId, setStatsUserId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const { toast } = useToast();
  const { user: me } = useUser();
  const { users, isLoading, isError, mutate } = useAdminUsers();

  const matching = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    const direction = sort === "oldest" || sort === "handle-asc" ? 1 : -1;
    return users
      .filter(
        (user) =>
          `${user.codeforcesHandle ?? ""} ${user.username ?? ""} ${user.email ?? ""}`
            .toLowerCase()
            .includes(term) &&
          (rankFilter === "all" || rankName(user.rating) === rankFilter) &&
          SEGMENTS.find(([key]) => key === segment)![2](user),
      )
      .sort(
        (a, b) =>
          direction *
          (sort.startsWith("handle")
            ? nameOf(a).localeCompare(nameOf(b))
            : sort === "login-recent"
              ? joined(a.lastLoginAt ?? "") - joined(b.lastLoginAt ?? "")
              : joined(a.createdAt) - joined(b.createdAt)),
      );
  }, [users, searchTerm, rankFilter, segment, sort]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, rankFilter, segment, sort, pageSize]);

  const totalPages = Math.max(1, Math.ceil(matching.length / pageSize));
  // after a delete the last page can empty out: step back instead of showing nothing
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);
  const start = (currentPage - 1) * pageSize;
  const pageUsers = matching.slice(start, start + pageSize);

  const syncRatings = async (ids: string[]) => {
    // only accounts with a Codeforces handle have a rating to sync
    const withHandle = new Set(
      users.filter((u) => u.codeforcesHandle).map((u) => u._id),
    );
    ids = ids.filter((id) => withHandle.has(id));
    if (!ids.length) {
      toast({ title: "None of these accounts has a Codeforces handle." });
      return;
    }
    setIsSyncing(true);
    try {
      const result = await syncBatchUserRatings(ids);
      await mutate();
      toast({
        title: "Ratings synced with Codeforces.",
        description: result.failed
          ? `Updated ${result.synced}. ${result.failed} handle(s) are no longer on Codeforces.`
          : `Updated ${result.synced} user(s).`,
        variant: "success",
        durationMs: 4000,
      });
    } catch (error) {
      toast({
        title: "Sync failed.",
        description:
          error instanceof Error
            ? error.message
            : "Codeforces did not answer. Try again in a minute.",
        variant: "destructive",
        durationMs: 4000,
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const confirmRoleChange = async () => {
    if (!roleChange) return;
    const { user, newRole } = roleChange;
    setUpdating(user._id);
    setRoleChange(null);

    try {
      await updateUserRole(user._id, newRole);
      await mutate();
      toast({
        title:
          newRole === "admin"
            ? `${nameOf(user)} is now an admin.`
            : `${nameOf(user)} is no longer an admin.`,
        variant: "success",
        durationMs: 5000,
      });
    } catch (error) {
      toast({
        title: "The role did not change.",
        description:
          error instanceof Error ? error.message : "Try again in a minute.",
        variant: "destructive",
        durationMs: 4000,
      });
    } finally {
      setUpdating(null);
    }
  };

  const toggleLock = async (user: User) => {
    const lock = !user.locked;
    setUpdating(user._id);
    try {
      await setUserLocked(user._id, lock);
      await mutate();
      toast({
        title: lock
          ? `${nameOf(user)} is locked out and signed out everywhere.`
          : `${nameOf(user)} can sign in again.`,
        variant: "success",
        durationMs: 5000,
      });
    } catch (error) {
      toast({
        title: lock
          ? "The account was not locked."
          : "The account was not unlocked.",
        description:
          error instanceof Error ? error.message : "Try again in a minute.",
        variant: "destructive",
        durationMs: 4000,
      });
    } finally {
      setUpdating(null);
    }
  };

  /** Runs one action on several accounts and says how many it reached. */
  const bulkLock = async (chosen: User[], lock: boolean) => {
    const targets = chosen.filter(
      (u) => u.role !== "admin" && !!u.locked !== lock,
    );
    if (!targets.length) {
      toast({
        title: lock
          ? "Nothing to lock: admins are skipped and the rest are locked already."
          : "Nothing to unlock.",
      });
      return;
    }
    setUpdating("bulk");
    const results = await Promise.allSettled(
      targets.map((u) => setUserLocked(u._id, lock)),
    );
    const failed = results.filter((r) => r.status === "rejected").length;
    await mutate();
    setUpdating(null);
    toast({
      title: `${lock ? "Locked" : "Unlocked"} ${targets.length - failed} account(s).`,
      description: failed
        ? `${failed} did not change. Try them again.`
        : undefined,
      variant: failed ? "destructive" : "success",
      durationMs: 5000,
    });
  };

  const signOut = async (user: User) => {
    setUpdating(user._id);
    try {
      await signOutUser(user._id);
      toast({
        title: `${nameOf(user)} is signed out on every device.`,
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "They were not signed out.",
        description:
          error instanceof Error ? error.message : "Try again in a minute.",
        variant: "destructive",
      });
    } finally {
      setUpdating(null);
    }
  };

  const exportCsv = (rows: User[]) =>
    downloadCsv(`upsolve-users-${new Date().toISOString().slice(0, 10)}.csv`, [
      [
        "Username",
        "Codeforces",
        "AtCoder",
        "Email",
        "Role",
        "Rating",
        "Locked",
        "Verified",
        "Joined",
        "Last login",
        "Last session",
      ],
      ...rows.map((u) => [
        u.username,
        u.codeforcesHandle,
        u.links?.atcoder,
        u.email,
        u.role,
        u.rating,
        u.locked ? "yes" : "no",
        u.isVerified ? "yes" : "no",
        u.createdAt,
        u.lastLoginAt,
        u.lastSessionAt ? new Date(u.lastSessionAt).toISOString() : "",
      ]),
    ]);

  const confirmDelete = async () => {
    if (!deleting) return;
    const name = nameOf(deleting);
    setIsDeleting(true);
    try {
      await deleteUser(deleting._id);
      await mutate();
      setDeleting(null);
      toast({
        title: `${name} was deleted.`,
        description: "The account and everything in it are gone.",
        variant: "success",
        durationMs: 5000,
      });
    } catch (error) {
      toast({
        title: "The account was not deleted.",
        description:
          error instanceof Error ? error.message : "Try again in a minute.",
        variant: "destructive",
        durationMs: 5000,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const toolbar = (
    <>
      <Input
        type="search"
        aria-label="Search by handle or username"
        placeholder="Search by handle or username"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="h-10 w-full sm:w-64"
      />
      <Select value={rankFilter} onValueChange={setRankFilter}>
        <SelectTrigger
          aria-label="Filter by rank"
          className="h-10 w-full sm:w-52"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All ranks</SelectItem>
          <SelectItem value={rankName(0)}>{rankName(0)}</SelectItem>
          {RANKS.map((rank) => (
            <SelectItem key={rank.name} value={rank.name}>
              {rank.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={sort} onValueChange={(value) => setSort(value as Sort)}>
        <SelectTrigger aria-label="Sort users" className="h-10 w-full sm:w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(SORTS).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );

  const segments = (
    <div role="tablist" aria-label="Show" className="u-tabs overflow-y-hidden">
      {SEGMENTS.map(([key, label, test]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={segment === key}
          onClick={() => setSegment(key)}
        >
          {label}{" "}
          <span className="t-num t-muted">{users.filter(test).length}</span>
        </button>
      ))}
    </div>
  );

  const props: UsersLayoutProps = {
    users: pageUsers,
    meId: me?._id,
    busyId: updating ?? (isSyncing ? "sync" : null),
    toolbar,
    segments,
    range: (
      <span className="t-sm t-num t-muted">
        {matching.length ? start + 1 : 0}–{start + pageUsers.length} of{" "}
        {matching.length}
      </span>
    ),
    pager: (
      <AdminPager
        page={currentPage}
        totalPages={totalPages}
        pageSize={pageSize}
        onPage={setCurrentPage}
        onPageSize={setPageSize}
      />
    ),
    onStats: setStatsUserId,
    onRole: (user, newRole) => setRoleChange({ user, newRole }),
    onLock: (user) => void toggleLock(user),
    onDelete: setDeleting,
    onSync: syncRatings,
    onSignOut: (user) => void signOut(user),
    onBulkLock: bulkLock,
    onExport: exportCsv,
  };

  const count = (test: (u: User) => boolean) =>
    isLoading ? "–" : users.filter(test).length.toLocaleString();

  return (
    <>
      <PageHead
        stats={[
          { label: "Accounts", value: count(() => true) },
          {
            label: "Signed in this week",
            value: count(
              (u) => Date.now() - joined(u.lastLoginAt ?? "") < WEEK,
            ),
          },
          {
            label: "New this week",
            value: count((u) => Date.now() - joined(u.createdAt) < WEEK),
          },
        ]}
        title="Users"
        description="Every account on the site. Search, filter, lock or sign someone out, and export the list."
      >
        <Button
          variant="outline"
          disabled={!matching.length}
          onClick={() => exportCsv(matching)}
        >
          <Download /> Export {matching.length}
        </Button>
        <Button
          variant="outline"
          onClick={() => void syncRatings(pageUsers.map((u) => u._id))}
          disabled={isSyncing || pageUsers.length === 0}
        >
          <RefreshCw className={cn(isSyncing && "animate-spin")} />
          {isSyncing ? "Syncing…" : "Sync this page"}
        </Button>
      </PageHead>

      {isLoading ? (
        <AdminState tone="loading" title="Loading users…" />
      ) : isError ? (
        <AdminState
          tone="error"
          title="The users did not load"
          description="The server did not answer. Try again in a minute."
          action={<AdminRetry onRetry={() => mutate()} />}
        />
      ) : (
        // a new page or filter starts with nothing selected
        <ConsoleLayout
          key={`${currentPage}|${pageSize}|${segment}|${searchTerm}|${rankFilter}|${sort}`}
          {...props}
        />
      )}

      <RoleConfirmationDialog
        change={roleChange}
        onClose={() => setRoleChange(null)}
        onConfirm={confirmRoleChange}
      />

      <DeleteUserDialog
        user={deleting}
        isDeleting={isDeleting}
        onClose={() => !isDeleting && setDeleting(null)}
        onConfirm={confirmDelete}
      />

      <UserProfileDialog
        statsBase="/api/admin/users"
        userId={statsUserId}
        open={!!statsUserId}
        onOpenChange={(open) => !open && setStatsUserId(null)}
      />
    </>
  );
}
