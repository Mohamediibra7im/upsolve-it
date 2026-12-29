"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  ChevronLeft,
  Lock,
  LockOpen,
  LogOut,
  Mail,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { UserProfileDialog } from "@/components/features/profile";
import Presence from "@/components/shared/Presence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAdmin } from "@/hooks/admin/useAdmin";
import { rankName } from "@/utils/rank";
import type { User } from "@/types/User";
import { AdminHead } from "./AdminFrame";
import { EventRow, type LoggedEvent } from "./EventRow";
import {
  at,
  Face,
  Load,
  nameOf,
  notConfirmed,
  Num,
  Panel,
  Quiet,
  Rating,
  Row,
  secondName,
  StandingBadge,
} from "./parts";
import { SessionText, type SessionRow } from "./SessionText";
import { deviceName } from "./device";
import { usePersonActions, type PersonActions } from "./usePersonActions";

type Account = User & {
  emailSentAt: number | null;
  weeklyReminder?: boolean;
  lastReminderAt?: string | null;
};
type PersonData = {
  user: Account;
  totals: {
    sessions: number;
    solved: number;
    average: number;
    queued: number;
    upsolved: number;
  };
  streak: { done: boolean; current: number; best: number };
  sessions: (SessionRow & { _id: string; status?: string })[];
  logins: {
    _id: string;
    deviceInfo?: string;
    ipAddress?: string;
    createdAt: string;
  }[];
  events: (LoggedEvent & { performedBy: string })[];
};

/** A judge handle and whether it was shown to be theirs. */
const Handle = ({ name, proven }: { name?: string; proven?: boolean }) =>
  name ? (
    <>
      {name}
      <Badge variant={proven ? "solved" : "pending"}>
        {proven ? "Verified" : "Not verified"}
      </Badge>
    </>
  ) : (
    <span className="t-muted font-normal">Not connected</span>
  );

function Facts({ user, does }: { user: Account; does: PersonActions }) {
  return (
    <Panel title="Account">
      <dl className="a-facts">
        <div>
          <dt>Email</dt>
          <dd>
            {user.email ?? (
              <span className="t-muted font-normal">None on file</span>
            )}
            {user.email && (
              <Badge variant={user.emailVerified ? "solved" : "pending"}>
                {user.emailVerified ? "Confirmed" : "Not confirmed"}
              </Badge>
            )}
          </dd>
        </div>
        {notConfirmed(user) && (
          <div>
            <dt>
              {user.emailSentAt
                ? `Confirmation email sent ${at(user.emailSentAt)}`
                : "No confirmation email on its way"}
            </dt>
            <dd>
              <Button
                variant="outline"
                size="sm"
                disabled={!!does.busy || user.locked}
                onClick={() => void does.sendEmail(user)}
              >
                <Mail />
                Send again
              </Button>
            </dd>
          </div>
        )}
        {user.pendingEmail && (
          <div>
            <dt>Changing to</dt>
            <dd>{user.pendingEmail}</dd>
          </div>
        )}
        <div>
          <dt>Codeforces</dt>
          <dd>
            <Handle name={user.codeforcesHandle} proven={user.isVerified} />
          </dd>
        </div>
        <div>
          <dt>AtCoder</dt>
          <dd>
            <Handle name={user.links?.atcoder} proven={user.atcoderVerified} />
          </dd>
        </div>
        <div>
          <dt>Joined</dt>
          <dd>{user.createdAt ? at(user.createdAt) : "Before we kept it"}</dd>
        </div>
        <div>
          <dt>Weekly reminder</dt>
          <dd>
            {user.weeklyReminder ? "On" : "Off"}
            {user.lastReminderAt && (
              <span className="t-muted font-normal">
                last sent {at(user.lastReminderAt)}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Public profile</dt>
          <dd>{user.publicProfile ? "Anyone can see it" : "Private"}</dd>
        </div>
      </dl>
    </Panel>
  );
}

export default function PersonPage({ id }: { id: string }) {
  const router = useRouter();
  const page = useAdmin<PersonData>(`users/${encodeURIComponent(id)}`);
  const does = usePersonActions(page.mutate);
  const [stats, setStats] = useState(false);
  const user = page.data?.user;

  return (
    <>
      <Link href="/admin/users" className="a-back">
        <ChevronLeft aria-hidden="true" />
        Users
      </Link>
      <AdminHead title={user ? nameOf(user) : "Person"} asTyped={!!user} />
      <Load from={page} what="account">
        {({ user, totals, streak, sessions, logins, events }) => (
          <div className="a-stack">
            <section className="u-panel a-panel a-hero" aria-label="Profile">
              <Face user={user} size={88} />
              <div className="a-row__text">
                <b>{secondName(user) || nameOf(user)}</b>
                <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <Rating rating={user.rating} />
                  <span>{rankName(user.rating)}</span>
                  <Presence online={user.online} lastSeenAt={user.lastSeenAt} />
                  <StandingBadge user={user} />
                </span>
              </div>
              <div className="a-hero__act">
                {user.locked ? (
                  <Button onClick={() => does.unlock(user)}>
                    <LockOpen />
                    Unlock
                  </Button>
                ) : (
                  does.canLock(user) && (
                    <Button
                      variant="destructive"
                      onClick={() => does.lock(user)}
                    >
                      <Lock />
                      Lock
                    </Button>
                  )
                )}
                <Button variant="outline" onClick={() => does.signOut(user)}>
                  <LogOut />
                  Sign out
                </Button>
                {user.codeforcesHandle && (
                  <Button
                    variant="outline"
                    disabled={!!does.busy}
                    onClick={() => void does.updateRating(user)}
                  >
                    <RefreshCw />
                    Update rating
                  </Button>
                )}
                <Button variant="outline" onClick={() => setStats(true)}>
                  <BarChart3 />
                  Statistics
                </Button>
              </div>
            </section>

            <div className="a-nums a-nums--row">
              <Num
                label="Sessions"
                value={totals.sessions}
                note={totals.average ? `average ${totals.average}` : undefined}
              />
              <Num label="Solved in sessions" value={totals.solved} />
              <Num
                label="Waiting to upsolve"
                value={totals.queued}
                note={`${totals.upsolved.toLocaleString("en")} done`}
              />
              <Num
                label="Daily streak"
                value={streak.current}
                note={`best ${streak.best}`}
              />
            </div>

            <div className="a-split a-half a-cols">
              <div className="a-stack">
                <Facts user={user} does={does} />
                <Panel title="Sessions" aside="The last 10">
                  {sessions.length ? (
                    <ul className="a-rows">
                      {sessions.map((s) => (
                        <SessionText key={s._id} session={s} />
                      ))}
                    </ul>
                  ) : (
                    <Quiet>No sessions yet.</Quiet>
                  )}
                </Panel>
                {!does.isMe(user) && (
                  <Panel title="Rights and removal">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        onClick={() => does.changeRole(user)}
                      >
                        <ShieldCheck />
                        {user.role === "admin" ? "Remove admin" : "Make admin"}
                      </Button>
                      {does.canLock(user) && (
                        <Button
                          variant="destructive"
                          onClick={() => does.remove(user)}
                        >
                          <Trash2 />
                          Delete account
                        </Button>
                      )}
                    </div>
                  </Panel>
                )}
              </div>
              <div className="a-stack">
                <Panel title="Devices" aside="Logged in right now">
                  {logins.length ? (
                    <ul className="a-rows">
                      {logins.map((l) => (
                        <Row
                          key={l._id}
                          Icon={MonitorSmartphone}
                          title={deviceName(l.deviceInfo)}
                          text={`Since ${at(l.createdAt)}${l.ipAddress ? `, from ${l.ipAddress}` : ""}`}
                        />
                      ))}
                    </ul>
                  ) : (
                    <Quiet>Not logged in anywhere.</Quiet>
                  )}
                </Panel>
                <Panel title="What happened" aside="Newest first">
                  {events.length ? (
                    <ul className="a-rows">
                      {events.map((e, i) => (
                        <EventRow
                          key={i}
                          event={e}
                          // in someone's own story, they are "they"
                          actor={
                            e.performedBy === user._id
                              ? null
                              : e.performedByHandle
                          }
                        />
                      ))}
                    </ul>
                  ) : (
                    <Quiet>Nothing was written down yet.</Quiet>
                  )}
                </Panel>
              </div>
            </div>
          </div>
        )}
      </Load>
      <UserProfileDialog
        statsBase="/api/admin/users"
        userId={id}
        open={stats}
        onOpenChange={setStats}
      />
      {does.dialogs(() => router.push("/admin/users"))}
    </>
  );
}
