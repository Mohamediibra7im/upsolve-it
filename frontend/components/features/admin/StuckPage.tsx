"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAdmin } from "@/hooks/admin/useAdmin";
import { AdminHead } from "./AdminFrame";
import { AdminState } from "./AdminState";
import {
  Chips,
  Load,
  nameOf,
  notConfirmed,
  Pager,
  plural,
  StandingBadge,
  Who,
  ago,
  type Person,
} from "./parts";
import { usePersonActions } from "./usePersonActions";

type Kind = "email" | "session";
type StuckData = {
  counts: Record<Kind, number>;
  page: number;
  pageSize: number;
  people: (Person & {
    email?: string | null;
    emailVerified?: boolean;
    emailSentAt: number | null;
    sessionsStarted: number;
    locked?: boolean;
    createdAt: string;
    lastSeenAt?: string | null;
  })[];
};

export default function StuckPage() {
  const [kind, setKind] = useState<Kind>("email");
  const [at, setAt] = useState(1);
  const page = useAdmin<StuckData>(`stuck?kind=${kind}&page=${at}`);
  const does = usePersonActions(page.mutate);

  return (
    <>
      <AdminHead />
      <Load from={page} what="sign-ups">
        {({ counts, people, pageSize }) => (
          <>
            <div className="a-bar">
              <Chips
                label="Where they stopped"
                options={[
                  ["email", "Never confirmed their email", counts.email],
                  ["session", "Never finished a session", counts.session],
                ]}
                value={kind}
                onChange={(next) => {
                  setKind(next);
                  setAt(1);
                }}
              />
            </div>
            {people.length ? (
              <ul
                className="a-cards a-cards--wide"
                data-busy={page.busy || undefined}
              >
                {people.map((u) => (
                  <li key={u._id} className="a-card">
                    <div className="a-card__top">
                      <Who user={u} size={48}>
                        {u.email ?? "No email on file"}
                      </Who>
                      {u.locked && <StandingBadge user={u} />}
                    </div>
                    <dl className="a-facts">
                      <div>
                        <dt>Signed up</dt>
                        <dd>{ago(u.createdAt)}</dd>
                      </div>
                      <div>
                        <dt>Last seen</dt>
                        <dd>
                          {u.lastSeenAt ? ago(u.lastSeenAt) : "Not since"}
                        </dd>
                      </div>
                      {notConfirmed(u) ? (
                        <div>
                          <dt>Last email to them</dt>
                          <dd>{u.emailSentAt ? ago(u.emailSentAt) : "None"}</dd>
                        </div>
                      ) : (
                        <div>
                          <dt>Sessions</dt>
                          <dd>
                            {u.sessionsStarted
                              ? `${plural(u.sessionsStarted, "session")} started, none finished`
                              : "None started"}
                          </dd>
                        </div>
                      )}
                    </dl>
                    {(notConfirmed(u) || u.email) && (
                      <div className="a-card__foot">
                        {notConfirmed(u) ? (
                          <Button
                            variant="outline"
                            disabled={!!does.busy || u.locked}
                            onClick={() => void does.sendEmail(u)}
                          >
                            <Mail />
                            {does.busy === u._id
                              ? "Sending…"
                              : "Send the email again"}
                          </Button>
                        ) : (
                          <a
                            className="u-btn"
                            href={`mailto:${u.email}?subject=${encodeURIComponent("Your first session on Upsolve It")}`}
                          >
                            <Mail aria-hidden="true" />
                            Write to {nameOf(u)}
                          </a>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <AdminState
                title="Nobody is stuck here"
                description={
                  kind === "email"
                    ? "Everyone who signed up has confirmed their email."
                    : "Everyone who signed up has finished a session."
                }
              />
            )}
            <Pager
              page={at}
              pageSize={pageSize}
              total={counts[kind]}
              onPage={setAt}
            />
          </>
        )}
      </Load>
      {does.dialogs()}
    </>
  );
}
