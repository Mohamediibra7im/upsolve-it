"use client";

import { useEffect, useState } from "react";
import { CircleStop, ListChecks, X } from "lucide-react";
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
  Pager,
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
  page: number;
  pageSize: number;
  sessions: Row[];
  modes: {
    mode: string;
    sessions: number;
    finished: number;
    solved: number;
    average: number;
  }[];
};

const TITLES: Record<View, string> = {
  running: "Running now",
  today: "Finished today",
  open: "Left open",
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
  const [at, setAt] = useState(1);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  // the first page links here with ?view=open
  useEffect(() => {
    if (new URLSearchParams(location.search).get("view") === "open")
      setView("open");
  }, []);
  const page = useAdmin<SessionsData>(
    `sessions?view=${view}&page=${at}`,
    60_000,
  );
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
  /** Many at once: the chosen ones, or every one left open. */
  const endMany = (
    title: string,
    body: string,
    path: string,
    sent?: { sessionIds: string[] },
  ) =>
    setQuestion({
      title,
      body: `${body} They count as given up: no score, and nobody's statistics change. This cannot be undone.`,
      yes: "End sessions",
      Icon: CircleStop,
      danger: true,
      run: async () => {
        const worked = await act(
          path,
          () =>
            apiClient.post<{ ended: number }>(
              `/api/admin/sessions/${path}`,
              sent,
            ),
          ({ ended }) => ({ title: `${plural(ended, "session")} ended.` }),
          "The sessions were not ended.",
        );
        if (worked) setChosen(new Set());
        await page.mutate();
      },
    });
  const endChosen = () =>
    endMany(
      `End ${plural(chosen.size, "session")}?`,
      view === "running"
        ? "People are in them right now, and lose what they solved so far."
        : "Their time ran out and nobody closed them.",
      "end-chosen",
      { sessionIds: [...chosen] },
    );
  const endAll = (count: number) =>
    endMany(
      `End all ${count.toLocaleString("en")} left open?`,
      "This ends every session whose time ran out, on every page of this list. One that ran out in the last 10 minutes stays, it may still be saving.",
      "end-open",
    );
  /** Takes all of these, or drops them when all are taken already. */
  const choose = (ids: string[]) => {
    const next = new Set(chosen);
    const all = ids.every((id) => next.has(id));
    for (const id of ids)
      if (all) next.delete(id);
      else next.add(id);
    setChosen(next);
  };

  return (
    <>
      <AdminHead />
      <Load from={page} what="sessions">
        {({ counts, sessions, modes, now, page: current, pageSize }) => (
          <div className="a-stack">
            <div className="a-bar">
              <Chips
                label="Show"
                options={[
                  ["running", "Running now", counts.running],
                  ["today", "Finished today", counts.today],
                  ["open", "Left open", counts.open],
                ]}
                value={view}
                onChange={(next) => {
                  setView(next);
                  setAt(1);
                  setChosen(new Set());
                }}
              />
              {view !== "today" && sessions.length > 0 && (
                <div className="a-bar__end">
                  <Button
                    variant="outline"
                    onClick={() => choose(sessions.map((s) => s._id))}
                  >
                    <ListChecks />
                    {sessions.every((s) => chosen.has(s._id))
                      ? "Clear page"
                      : "Choose page"}
                  </Button>
                  {view === "open" && (
                    <Button
                      variant="destructive"
                      onClick={() => endAll(counts.open)}
                    >
                      <CircleStop />
                      End all {counts.open.toLocaleString("en")}
                    </Button>
                  )}
                </div>
              )}
            </div>
            <Panel title={TITLES[view]}>
              {sessions.length ? (
                <ul
                  className="a-rows a-rows--two"
                  data-busy={page.busy || undefined}
                >
                  {sessions.map((s) => (
                    <SessionText
                      key={s._id}
                      session={s}
                      user={s.user}
                      text={describe(s, view, now)}
                      pick={
                        view === "today"
                          ? undefined
                          : {
                              label: `Choose the session of ${nameOf(s.user)}`,
                              chosen: chosen.has(s._id),
                              onChoose: () => choose([s._id]),
                            }
                      }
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
              <Pager
                page={current}
                pageSize={pageSize}
                total={counts[view]}
                onPage={setAt}
              />
            </Panel>
            <Panel title="By mode" aside="Average score, last 30 days">
              {modes.length ? (
                <ul className="a-modes">
                  {modes.map((m) => (
                    <li key={m.mode} className="a-row">
                      <span className="a-row__text">
                        <b>
                          {modeName(m.mode)}
                          <span>{m.average || "None"}</span>
                        </b>
                        <span>
                          {m.finished} of {m.sessions} finished, {m.solved}{" "}
                          solved
                        </span>
                        <Bar
                          className="mt-2"
                          value={(m.finished / m.sessions) * 100}
                          label={`${modeName(m.mode)}: sessions finished`}
                        />
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Quiet>No sessions in the last 30 days.</Quiet>
              )}
            </Panel>
          </div>
        )}
      </Load>
      {chosen.size > 0 && (
        <div role="group" aria-label="Chosen sessions" className="a-picked">
          <b aria-live="polite">{chosen.size} chosen</b>
          <Button variant="destructive" onClick={endChosen}>
            <CircleStop />
            End chosen
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Choose none"
            onClick={() => setChosen(new Set())}
          >
            <X />
          </Button>
        </div>
      )}
      <Ask question={question} onClose={() => setQuestion(null)} />
    </>
  );
}
