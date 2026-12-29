"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bug,
  Check,
  CircleHelp,
  Lightbulb,
  Reply,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAct, useAdmin } from "@/hooks/admin/useAdmin";
import { apiClient } from "@/lib/apiClient";
import { AdminHead } from "./AdminFrame";
import { AdminState } from "./AdminState";
import {
  Ask,
  at,
  Chips,
  Load,
  nameOf,
  Pager,
  Who,
  type Person,
  type Question,
} from "./parts";

type Message = {
  _id: string;
  kind: "bug" | "idea" | "question";
  message: string;
  page: string;
  email: string | null;
  done: boolean;
  createdAt: string;
  user: (Person & { email?: string | null }) | null;
};
type FeedbackData = { messages: Message[]; open: number; closed: number };

const PAGE = 20;
const KINDS = {
  bug: { label: "Bug", variant: "failed", Icon: Bug },
  idea: { label: "Idea", variant: "accent", Icon: Lightbulb },
  question: { label: "Question", variant: "pending", Icon: CircleHelp },
} as const;

/** The answer goes out from the admin's own mail program, with their words. */
const replyHref = (m: Message, address: string) =>
  `mailto:${address}?subject=${encodeURIComponent("Your message to Upsolve It")}&body=${encodeURIComponent(
    `\n\n${m.message
      .slice(0, 800)
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n")}`,
  )}`;

export default function FeedbackPage() {
  const [done, setDone] = useState<"0" | "1">("0");
  const [current, setCurrent] = useState(1);
  const page = useAdmin<FeedbackData>(
    `feedback?done=${done}&limit=${PAGE}&offset=${(current - 1) * PAGE}`,
    60_000,
  );
  const { busy, act } = useAct();
  const [question, setQuestion] = useState<Question | null>(null);

  const mark = async (m: Message) => {
    const worked = await act(
      m._id,
      () => apiClient.patch(`/api/admin/feedback/${m._id}`, { done: !m.done }),
      m.done ? "It waits for an answer again." : "Marked as done.",
      "The message did not change.",
    );
    if (worked) await page.mutate();
  };
  const remove = (m: Message) =>
    setQuestion({
      title: "Delete this message?",
      body: `The message from ${m.user ? nameOf(m.user) : (m.email ?? "a visitor")} is gone for good. To keep it out of the way, mark it as done instead.`,
      yes: "Delete it",
      Icon: Trash2,
      danger: true,
      run: async () => {
        const worked = await act(
          m._id,
          () => apiClient.delete(`/api/admin/feedback/${m._id}`),
          "The message is gone.",
          "The message was not deleted.",
        );
        if (worked) await page.mutate();
      },
    });

  return (
    <>
      <AdminHead />
      <Load from={page} what="messages">
        {({ messages, open, closed }) => (
          <>
            <div className="a-bar">
              <Chips
                label="Show"
                options={[
                  ["0", "Waiting", open],
                  ["1", "Done", closed],
                ]}
                value={done}
                onChange={(next) => {
                  setDone(next);
                  setCurrent(1);
                }}
              />
            </div>
            {messages.length ? (
              <ul
                className="a-cards a-cards--wide"
                data-busy={page.busy || undefined}
              >
                {messages.map((m) => {
                  const { label, variant, Icon } = KINDS[m.kind];
                  const address = m.user?.email ?? m.email;
                  return (
                    <li key={m._id} className="a-card">
                      <div className="a-card__top">
                        {m.user ? (
                          <Who user={m.user}>
                            {address ?? "No email on file"}
                          </Who>
                        ) : (
                          <span className="a-row__text">
                            <b>Visitor</b>
                            <span>{address ?? "Left no email"}</span>
                          </span>
                        )}
                        <Badge variant={variant} className="self-start">
                          <Icon />
                          {label}
                        </Badge>
                      </div>
                      {/* plain text, typed by anyone */}
                      <p className="a-text">{m.message}</p>
                      <p className="t-sm t-muted">
                        {at(m.createdAt)}
                        {m.page && (
                          <>
                            , from{" "}
                            <Link
                              href={m.page}
                              className="break-all text-ink hover:text-accent-ink"
                            >
                              {m.page}
                            </Link>
                          </>
                        )}
                      </p>
                      <div className="a-card__foot">
                        {address && (
                          <a href={replyHref(m, address)} className="u-btn">
                            <Reply aria-hidden="true" />
                            Reply
                          </a>
                        )}
                        <Button
                          variant="outline"
                          disabled={busy === m._id}
                          onClick={() => void mark(m)}
                        >
                          {m.done ? <RotateCcw /> : <Check />}
                          {m.done ? "Open again" : "Mark as done"}
                        </Button>
                        <Button
                          variant="destructive"
                          size="icon"
                          className="!flex-none"
                          disabled={busy === m._id}
                          aria-label="Delete this message"
                          onClick={() => remove(m)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <AdminState
                title={done === "0" ? "Nothing to answer" : "Nothing done yet"}
                description="Messages come from the contact page and from Report a bug in every menu."
              />
            )}
            <Pager
              page={current}
              pageSize={PAGE}
              total={done === "0" ? open : closed}
              onPage={setCurrent}
            />
          </>
        )}
      </Load>
      <Ask question={question} onClose={() => setQuestion(null)} />
    </>
  );
}
