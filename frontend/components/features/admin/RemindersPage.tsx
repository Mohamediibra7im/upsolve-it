"use client";

import { useState } from "react";
import { Send, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAct, useAdmin } from "@/hooks/admin/useAdmin";
import { apiClient } from "@/lib/apiClient";
import { AdminHead } from "./AdminFrame";
import {
  Ask,
  at,
  Load,
  Num,
  Panel,
  plural,
  Quiet,
  Row,
  type Person,
  type Question,
} from "./parts";

type RemindersData = {
  configured: boolean;
  running: boolean;
  lastRun: {
    startedAt: string;
    finishedAt: string | null;
    sent: number;
    failed: number;
  } | null;
  nextRunAt: string | number | null;
  switchedOn: number;
  dueCount: number;
  lastDay: number;
  people: (Person & { lastReminderAt?: string | null })[];
};

function lastRunText({ lastRun, running }: RemindersData) {
  if (running && lastRun)
    return `Sending right now: ${plural(lastRun.sent, "email")} so far.`;
  if (!lastRun) return "No run since the server last started.";
  return `Started ${at(lastRun.startedAt)}: ${plural(lastRun.sent, "email")} sent, ${lastRun.failed || "none"} failed.`;
}

export default function RemindersPage() {
  // a run takes minutes: look more often than the other pages do
  const page = useAdmin<RemindersData>("reminders", 15_000);
  const { act } = useAct();
  const [question, setQuestion] = useState<Question | null>(null);
  const askToRun = (due: number) =>
    setQuestion({
      title: "Send the reminders now?",
      body: `Up to ${plural(due, "person", "people")} get the weekly email about their unsolved problems. Nobody gets it twice in a week. An email that is sent cannot be taken back.`,
      yes: "Send them",
      Icon: Send,
      run: async () => {
        await act(
          "run",
          () =>
            apiClient.post<{ started: boolean }>("/api/admin/reminders/run"),
          ({ started }) => ({
            title: started
              ? "The reminders are on their way."
              : "A run is going on already.",
          }),
          "The reminders did not start.",
        );
        await page.mutate();
      },
    });

  return (
    <>
      <AdminHead />
      <Load from={page} what="reminders">
        {(data) => (
          <div className="a-stack">
            {!data.configured && (
              <p role="status" className="a-stale">
                <TriangleAlert aria-hidden="true" />
                <span>
                  The site has no mailbox, so no reminder can leave it.
                </span>
              </p>
            )}
            <div className="a-nums a-nums--row">
              <Num
                label="Due within a day"
                value={data.dueCount}
                note={`of ${data.switchedOn.toLocaleString("en")} who want it`}
              />
              <Num label="Sent, last 24 hours" value={data.lastDay} />
              <Num
                label="Next run"
                value={
                  data.nextRunAt
                    ? new Date(data.nextRunAt).toLocaleTimeString("en-GB", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "None"
                }
                note={data.nextRunAt ? at(data.nextRunAt) : undefined}
              />
            </div>
            <Panel title="Last run">
              <ul className="a-rows">
                <Row
                  Icon={Send}
                  title={lastRunText(data)}
                  text="It runs by itself through the day"
                >
                  <Button
                    disabled={
                      !data.configured || data.running || !data.dueCount
                    }
                    onClick={() => askToRun(data.dueCount)}
                  >
                    <Send />
                    {data.running ? "Sending…" : "Run it now"}
                  </Button>
                </Row>
              </ul>
            </Panel>
            <Panel
              title="Who is next"
              aside={
                data.dueCount > data.people.length
                  ? `${data.people.length} of ${data.dueCount.toLocaleString("en")}`
                  : undefined
              }
            >
              {data.people.length ? (
                <ul className="a-rows a-rows--grid">
                  {data.people.map((u) => (
                    <Row
                      key={u._id}
                      user={u}
                      text={
                        u.lastReminderAt
                          ? `Last one ${at(u.lastReminderAt)}`
                          : "Never got one"
                      }
                    />
                  ))}
                </ul>
              ) : (
                <Quiet>Nobody is due within a day.</Quiet>
              )}
            </Panel>
          </div>
        )}
      </Load>
      <Ask question={question} onClose={() => setQuestion(null)} />
    </>
  );
}
