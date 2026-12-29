"use client";

import { useEffect, useState } from "react";
import { CircleStop } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Bar } from "@/components/ui/kit";
import { useAct, useAdmin } from "@/hooks/admin/useAdmin";
import { apiClient } from "@/lib/apiClient";
import { AdminHead } from "./AdminFrame";
import {
  Ask,
  at,
  Chips,
  Load,
  nameOf,
  Panel,
  plural,
  Quiet,
  span,
  type Person,
  type Question,
} from "./parts";
import { modeName, SessionText, type SessionRow } from "./SessionText";

type View = "running" | "today" | "open";
type Row = SessionRow & {
  _id: string;
  user: Person | null;
  roomCode: string | null;
};
type SessionsData = {
  now: number;
  counts: Record<View, number>;
  sessions: Row[];
  modes: {
    mode: string;
    sessions: number;
    finished: number;
    solved: number;
    average: number;
  }[];
};

const EMPTY: Record<View, string> = {
  running: "Nobody is in a session right now.",
  today: "No session has finished today yet.",
  open: "Nobody left a session open.",
};

function describe(s: Row, view: View, now: number) {
  const when = {
    running: `${span(s.endTime - now)} left`,
    today: `finished ${at(s.endTime)}`,
    open: `time ran out ${span(now - s.endTime)} ago`,
  }[view];
  return `${modeName(s.trainingMode)}${s.roomCode ? ` in room ${s.roomCode}` : ""}, ${s.solvedCount} of ${s.problems} solved, ${when}`;
}

export default function SessionsPage() {
  const [view, setView] = useState<View>("running");
  // the first page links here with ?view=open
  useEffect(() => {
    if (new URLSearchParams(location.search).get("view") === "open")
      setView("open");
  }, []);
  const page = useAdmin<SessionsData>(`sessions?view=${view}`, 60_000);
  const { act } = useAct();
  const [question, setQuestion] = useState<Question | null>(null);
  const end = (s: Row) =>
    setQuestion({
      title: `End this session${s.user ? ` of ${nameOf(s.user)}` : ""}?`,
      user: s.user ?? undefined,
      body: "It counts as given up: no score, and nothing in their statistics changes. They can start a new one right away.",
      yes: "End session",
      Icon: CircleStop,
      danger: true,
      run: async () => {
        await act(
          s._id,
          () => apiClient.post(`/api/admin/sessions/${s._id}/end`),
          "The session is over.",
          "The session was not ended.",
        );
        await page.mutate();
      },
    });

  return (
    <>
      <AdminHead />
      <Load from={page} what="sessions">
        {({ counts, sessions, modes, now }) => (
          <>
            <div className="a-bar">
              <Chips
                label="Show"
                options={[
                  ["running", "Running now", counts.running],
                  ["today", "Finished today", counts.today],
                  ["open", "Left open", counts.open],
                ]}
                value={view}
                onChange={setView}
              />
            </div>
            <div className="a-split">
              <Panel
                title={
                  {
                    running: "Running now",
                    today: "Finished today",
                    open: "Left open",
                  }[view]
                }
                aside={
                  counts[view] > sessions.length
                    ? `${sessions.length} of ${counts[view].toLocaleString("en")}`
                    : undefined
                }
              >
                {sessions.length ? (
                  <ul className="a-rows" data-busy={page.busy || undefined}>
                    {sessions.map((s) => (
                      <SessionText
                        key={s._id}
                        session={s}
                        user={s.user}
                        text={describe(s, view, now)}
                      >
                        {view !== "today" && (
                          <Button variant="outline" onClick={() => end(s)}>
                            <CircleStop />
                            End
                          </Button>
                        )}
                      </SessionText>
                    ))}
                  </ul>
                ) : (
                  <Quiet>{EMPTY[view]}</Quiet>
                )}
              </Panel>
              <Panel title="By mode" aside="Last 30 days">
                {modes.length ? (
                  <ul className="a-rows">
                    {modes.map((m) => (
                      <li key={m.mode} className="a-row a-row--tall">
                        <span className="a-row__text">
                          <b>{modeName(m.mode)}</b>
                          <span>
                            {plural(m.sessions, "session")}, {m.finished}{" "}
                            finished, {plural(m.solved, "problem")} solved
                          </span>
                          <Bar
                            className="mt-2"
                            value={(m.finished / m.sessions) * 100}
                            label={`${modeName(m.mode)}: sessions finished`}
                          />
                        </span>
                        <span className="a-row__side a-big">
                          <b>{m.average || "None"}</b>
                          average
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Quiet>No sessions in the last 30 days.</Quiet>
                )}
              </Panel>
            </div>
          </>
        )}
      </Load>
      <Ask question={question} onClose={() => setQuestion(null)} />
    </>
  );
}
