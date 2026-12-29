"use client";

import { Lock, LockOpen, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdmin } from "@/hooks/admin/useAdmin";
import { AdminHead } from "./AdminFrame";
import { sentenceOf } from "./events";
import {
  Load,
  Num,
  Panel,
  plural,
  Quiet,
  Row,
  ago,
  StandingBadge,
  type Person,
} from "./parts";
import { usePersonActions } from "./usePersonActions";

type Member = Person & { role?: string; locked?: boolean };
type SecurityData = {
  failed: { user: Member; times: number; last: string; addresses: number }[];
  changes: { user: Member; action: string; at: string }[];
  logins: { user: Member; count: number; last: string }[];
  openLogins: number;
  locked: Member[];
};

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

export default function SecurityPage() {
  const page = useAdmin<SecurityData>("security", 60_000);
  const does = usePersonActions(page.mutate);
  const signOut = (user: Member) => (
    <Button variant="outline" onClick={() => does.signOut(user)}>
      <LogOut />
      Sign out
    </Button>
  );

  return (
    <>
      <AdminHead />
      <Load from={page} what="log-ins">
        {({ failed, changes, logins, openLogins, locked }) => (
          <div className="a-stack">
            <div className="a-nums a-nums--row">
              <Num
                label="Wrong passwords, 7 days"
                value={failed.reduce((sum, f) => sum + f.times, 0)}
                note={`on ${plural(failed.length, "account")}`}
              />
              <Num label="Open log-ins" value={openLogins} />
              <Num label="Locked accounts" value={locked.length} />
            </div>
            <div className="a-split a-half a-cols">
              <div className="a-stack">
                <Panel title="Wrong passwords" aside="Last 7 days, most first">
                  {failed.length ? (
                    <ul className="a-rows">
                      {failed.map((f) => (
                        <Row
                          key={f.user._id}
                          user={f.user}
                          text={`${plural(f.times, "time")} from ${plural(f.addresses, "address", "addresses")}, last ${ago(f.last)}`}
                          side={
                            f.user.locked && <StandingBadge user={f.user} />
                          }
                        >
                          {signOut(f.user)}
                          {does.canLock(f.user) && !f.user.locked && (
                            <Button
                              variant="destructive"
                              onClick={() => does.lock(f.user)}
                            >
                              <Lock />
                              Lock
                            </Button>
                          )}
                        </Row>
                      ))}
                    </ul>
                  ) : (
                    <Quiet>Nobody typed a wrong password this week.</Quiet>
                  )}
                </Panel>
                <Panel
                  title="Passwords and emails changed"
                  aside="Newest first"
                >
                  {changes.length ? (
                    <ul className="a-rows">
                      {changes.map((c, i) => (
                        <Row
                          key={i}
                          user={c.user}
                          text={`${capital(sentenceOf(c.action))}, ${ago(c.at)}`}
                        />
                      ))}
                    </ul>
                  ) : (
                    <Quiet>None yet.</Quiet>
                  )}
                </Panel>
              </div>
              <div className="a-stack">
                <Panel title="Open log-ins" aside="Most devices first">
                  {logins.length ? (
                    <ul className="a-rows">
                      {logins.map((l) => (
                        <Row
                          key={l.user._id}
                          user={l.user}
                          text={`${plural(l.count, "device")}, newest ${ago(l.last)}`}
                        >
                          {signOut(l.user)}
                        </Row>
                      ))}
                    </ul>
                  ) : (
                    <Quiet>Nobody is logged in.</Quiet>
                  )}
                </Panel>
                <Panel title="Locked accounts">
                  {locked.length ? (
                    <ul className="a-rows">
                      {locked.map((u) => (
                        <Row
                          key={u._id}
                          user={u}
                          text="Cannot log in until you unlock them"
                        >
                          <Button
                            variant="outline"
                            onClick={() => does.unlock(u)}
                          >
                            <LockOpen />
                            Unlock
                          </Button>
                        </Row>
                      ))}
                    </ul>
                  ) : (
                    <Quiet>Nobody is locked out.</Quiet>
                  )}
                </Panel>
              </div>
            </div>
          </div>
        )}
      </Load>
      {does.dialogs()}
    </>
  );
}
