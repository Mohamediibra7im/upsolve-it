"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Download,
  Flame,
  Lock,
  LockOpen,
  MoreHorizontal,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Presence from "@/components/shared/Presence";
import { useAdmin } from "@/hooks/admin/useAdmin";
import { apiClient } from "@/lib/apiClient";
import { downloadCsv } from "@/lib/csv";
import { rankName } from "@/utils/rank";
import type { User } from "@/types/User";
import { AdminHead } from "./AdminFrame";
import { AdminState } from "./AdminState";
import {
  Chips,
  Face,
  isNew,
  Load,
  nameOf,
  notConfirmed,
  Pager,
  plural,
  Rating,
  secondName,
  StandingBadge,
} from "./parts";
import { usePersonActions, type PersonActions } from "./usePersonActions";

type Member = User & { streak: number };
const PAGE = 24;

const time = (at?: string | number | null) =>
  at ? new Date(at).getTime() || 0 : 0;
/** The newest sign of life: many accounts are older than the last-seen mark. */
const lastSeen = (u: Member) =>
  Math.max(time(u.lastSeenAt), time(u.lastLoginAt), time(u.lastSessionAt));

const SHOWN: Record<string, [label: string, test: (u: Member) => boolean]> = {
  all: ["Everyone", () => true],
  new: ["New this week", isNew],
  unconfirmed: ["Not confirmed", notConfirmed],
  locked: ["Locked", (u) => !!u.locked],
  admins: ["Admins", (u) => u.role === "admin"],
};
const SORTS: Record<
  string,
  [label: string, by: (a: Member, b: Member) => number]
> = {
  seen: [
    "Last seen",
    (a, b) =>
      Number(!!b.online) - Number(!!a.online) || lastSeen(b) - lastSeen(a),
  ],
  newest: ["Newest", (a, b) => time(b.createdAt) - time(a.createdAt)],
  oldest: ["Oldest", (a, b) => time(a.createdAt) - time(b.createdAt)],
  name: ["Name", (a, b) => nameOf(a).localeCompare(nameOf(b))],
  rating: ["Rating", (a, b) => (b.rating || 0) - (a.rating || 0)],
  streak: ["Streak", (a, b) => b.streak - a.streak],
};

const exportCsv = (rows: Member[]) =>
  downloadCsv(`upsolve-users-${new Date().toISOString().slice(0, 10)}.csv`, [
    [
      "Username",
      "Name",
      "Codeforces",
      "AtCoder",
      "Email",
      "Email confirmed",
      "Role",
      "Rating",
      "Streak",
      "Locked",
      "Joined",
      "Last seen",
    ],
    ...rows.map((u) => [
      u.username,
      u.displayName,
      u.codeforcesHandle,
      u.links?.atcoder,
      u.email,
      u.emailVerified ? "yes" : "no",
      u.role,
      u.rating,
      u.streak,
      u.locked ? "yes" : "no",
      u.createdAt,
      lastSeen(u) ? new Date(lastSeen(u)).toISOString() : "",
    ]),
  ]);

/** The three dots of a person's card. */
function PersonMenu({ user, does }: { user: Member; does: PersonActions }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="u-btn--sm -mr-2 ml-auto self-start"
          disabled={does.busy === user._id}
          aria-label={`Actions for ${nameOf(user)}`}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/admin/users/${user._id}`}>Open</Link>
        </DropdownMenuItem>
        {user.codeforcesHandle && (
          <DropdownMenuItem onSelect={() => void does.updateRating(user)}>
            Update rating
          </DropdownMenuItem>
        )}
        {notConfirmed(user) && !user.locked && (
          <DropdownMenuItem onSelect={() => void does.sendEmail(user)}>
            Send the email again
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => does.signOut(user)}>
          Sign out everywhere
        </DropdownMenuItem>
        {!does.isMe(user) && (
          <DropdownMenuItem onSelect={() => does.changeRole(user)}>
            {user.role === "admin" ? "Remove admin" : "Make admin"}
          </DropdownMenuItem>
        )}
        {user.locked ? (
          <DropdownMenuItem onSelect={() => does.unlock(user)}>
            Unlock
          </DropdownMenuItem>
        ) : (
          does.canLock(user) && (
            <DropdownMenuItem onSelect={() => does.lock(user)}>
              Lock
            </DropdownMenuItem>
          )
        )}
        {does.canLock(user) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-failed"
              onSelect={() => does.remove(user)}
            >
              Delete account
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function PersonCard({
  user,
  chosen,
  onChoose,
  does,
}: {
  user: Member;
  chosen: boolean;
  onChoose: () => void;
  does: PersonActions;
}) {
  const seen = lastSeen(user);
  return (
    <li className="a-card" data-chosen={chosen || undefined}>
      <div className="a-card__top">
        <button
          type="button"
          className="a-pick"
          aria-pressed={chosen}
          aria-label={`Choose ${nameOf(user)}`}
          onClick={onChoose}
        >
          <Face user={user} />
          <i aria-hidden="true">
            <Check className="size-5" />
          </i>
        </button>
        <span className="a-row__text">
          <Link href={`/admin/users/${user._id}`} className="a-card__name">
            {nameOf(user)}
          </Link>
          <span>{secondName(user) || user.email || "No email"}</span>
        </span>
        <PersonMenu user={user} does={does} />
      </div>
      <div className="a-card__line">
        <Rating rating={user.rating} />
        <StandingBadge user={user} />
      </div>
      <div className="a-card__line">
        {user.online || seen ? (
          <Presence
            online={user.online}
            lastSeenAt={new Date(seen).toISOString()}
          />
        ) : (
          <span>Not seen yet</span>
        )}
        <span className="a-streak" data-on={user.streak > 0 || undefined}>
          <Flame aria-hidden="true" />
          {user.streak}
          <span className="sr-only">day streak</span>
        </span>
      </div>
    </li>
  );
}

export default function PeoplePage() {
  const page = useAdmin<{ users: Member[]; total: number }>("users", 300_000);
  const does = usePersonActions(page.mutate);
  const [term, setTerm] = useState("");
  const [shown, setShown] = useState("all");
  const [sort, setSort] = useState("seen");
  const [at, setAt] = useState(1);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  // the log links here with ?q=name (read once; no Suspense needed)
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q");
    if (q) setTerm(q);
  }, []);

  const users = page.data?.users;
  const chips = useMemo(
    () =>
      Object.entries(SHOWN).map(
        ([key, [label, test]]) =>
          [key, label, users?.filter(test).length ?? 0] as const,
      ),
    [users],
  );
  const matching = useMemo(() => {
    const words = term.trim().toLowerCase();
    return (users ?? [])
      .filter(
        (u) =>
          SHOWN[shown][1](u) &&
          // a rank's name works too: "expert" lists the experts
          `${u.username} ${u.codeforcesHandle ?? ""} ${u.displayName ?? ""} ${u.email ?? ""} ${u.links?.atcoder ?? ""} ${rankName(u.rating)}`
            .toLowerCase()
            .includes(words),
      )
      .sort(SORTS[sort][1]);
  }, [users, term, shown, sort]);
  // a list that got shorter steps back instead of showing nothing
  const current = Math.min(at, Math.max(1, Math.ceil(matching.length / PAGE)));
  const people = matching.slice((current - 1) * PAGE, current * PAGE);
  const picked = (users ?? []).filter((u) => chosen.has(u._id));
  const lock = !picked.length || picked.some((u) => !u.locked);

  const choose = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  };
  const from =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setAt(1);
    };

  const updateRatings = () =>
    does.run(
      "picked",
      () =>
        apiClient.post<{ synced: number; failed: number }>(
          "/api/admin/users/sync-batch",
          {
            userIds: picked.filter((u) => u.codeforcesHandle).map((u) => u._id),
          },
        ),
      (result) => {
        const { synced, failed } = result as { synced: number; failed: number };
        return {
          title: `${plural(synced, "rating")} up to date.`,
          description: failed
            ? `${plural(failed, "handle")} no longer on Codeforces.`
            : undefined,
        };
      },
      "The ratings were not updated.",
    );
  const lockPicked = () =>
    does.ask({
      title: `${lock ? "Lock" : "Unlock"} ${plural(picked.length, "account")}?`,
      body: lock
        ? `${picked.map(nameOf).join(", ")}. They are signed out on every device and cannot log in until you unlock them. Admins are left out.`
        : `${picked.map(nameOf).join(", ")}. They can log in again right away.`,
      yes: lock ? "Lock accounts" : "Unlock accounts",
      Icon: lock ? Lock : LockOpen,
      danger: lock,
      run: async () => {
        const worked = await does.run(
          "picked",
          () =>
            apiClient.post<{ changed: number; skipped: number }>(
              "/api/admin/users/lock-batch",
              { userIds: picked.map((u) => u._id), locked: lock },
            ),
          (result) => {
            const { changed, skipped } = result as {
              changed: number;
              skipped: number;
            };
            return {
              title: `${plural(changed, "account")} ${lock ? "locked" : "unlocked"}.`,
              description: skipped
                ? `${skipped} left as they were.`
                : undefined,
            };
          },
          "The accounts did not change.",
        );
        if (worked) setChosen(new Set());
      },
    });

  return (
    <>
      <AdminHead />
      <div className="a-bar">
        <div className="a-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            className="u-input"
            aria-label="Search people"
            placeholder="Handle, name or email"
            value={term}
            onChange={(e) => from(setTerm)(e.target.value)}
          />
        </div>
        <Chips
          label="Show"
          options={chips}
          value={shown}
          onChange={from(setShown)}
        />
        <div className="a-bar__end">
          <Button
            variant="outline"
            className="h-11"
            disabled={!matching.length}
            onClick={() => exportCsv(matching)}
          >
            <Download />
            Export
          </Button>
          <Select value={sort} onValueChange={from(setSort)}>
            <SelectTrigger aria-label="Sort by">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SORTS).map(([key, [label]]) => (
                <SelectItem key={key} value={key}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Load from={page} what="people">
        {(data) => (
          <>
            {data.total > data.users.length && (
              <p className="t-sm t-muted mb-4">
                Showing the newest {data.users.length.toLocaleString("en")} of{" "}
                {data.total.toLocaleString("en")} accounts. Older ones are not
                in this list yet.
              </p>
            )}
            {people.length ? (
              <ul className="a-cards">
                {people.map((u) => (
                  <PersonCard
                    key={u._id}
                    user={u}
                    chosen={chosen.has(u._id)}
                    onChoose={() => choose(u._id)}
                    does={does}
                  />
                ))}
              </ul>
            ) : (
              <AdminState
                title="Nobody matches"
                description="Try fewer letters, or show everyone."
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setTerm("");
                      from(setShown)("all");
                    }}
                  >
                    Show everyone
                  </Button>
                }
              />
            )}
            <Pager
              page={current}
              pageSize={PAGE}
              total={matching.length}
              onPage={setAt}
            />
          </>
        )}
      </Load>

      {picked.length > 0 && (
        <div role="group" aria-label="Chosen people" className="a-picked">
          <b aria-live="polite">{picked.length} chosen</b>
          <Button
            variant="outline"
            disabled={!!does.busy || !picked.some((u) => u.codeforcesHandle)}
            onClick={() => void updateRatings()}
          >
            <RefreshCw />
            Update rating
          </Button>
          <Button variant="outline" disabled={!!does.busy} onClick={lockPicked}>
            {lock ? <Lock /> : <LockOpen />}
            {lock ? "Lock" : "Unlock"}
          </Button>
          <Button variant="outline" onClick={() => exportCsv(picked)}>
            <Download />
            Export
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Choose nobody"
            onClick={() => setChosen(new Set())}
          >
            <X />
          </Button>
        </div>
      )}
      {does.dialogs()}
    </>
  );
}
