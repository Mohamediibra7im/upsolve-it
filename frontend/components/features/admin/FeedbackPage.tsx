"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bug,
  Check,
  CheckCheck,
  CircleHelp,
  Clock,
  LayoutGrid,
  Lightbulb,
  Mail,
  Pencil,
  Reply,
  RotateCcw,
  Trash2,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { firstLine } from "@/components/features/feedback/replies";
import { useAct, useAdmin } from "@/hooks/admin/useAdmin";
import { apiClient } from "@/lib/apiClient";
import { AdminHead } from "./AdminFrame";
import { AdminState } from "./AdminState";
import ReplyEditor from "./ReplyEditor";
import {
  Ask,
  at,
  Chips,
  Face,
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
  /** Markdown; only a member can have one. */
  reply?: string | null;
  repliedAt?: string | null;
  seenAt?: string | null;
  user: (Person & { email?: string | null }) | null;
};
type FeedbackData = { messages: Message[]; open: number; closed: number };

const PAGE = 12;
const KINDS = {
  bug: { label: "Bug", variant: "failed", Icon: Bug },
  idea: { label: "Idea", variant: "accent", Icon: Lightbulb },
  question: { label: "Question", variant: "pending", Icon: CircleHelp },
} as const;

/** A visitor has no account to read a reply in: theirs goes out from the
 *  admin's own mail program, with their words. */
const mailHref = (m: Message, address: string) =>
  `mailto:${address}?subject=${encodeURIComponent("Your message to Upsolve It")}&body=${encodeURIComponent(
    `\n\n${m.message
      .slice(0, 800)
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n")}`,
  )}`;

const nameIn = (m: Message) => (m.user ? nameOf(m.user) : "Visitor");

const Photo = ({ m }: { m: Message }) =>
  m.user ? (
    <Face user={m.user} size={40} />
  ) : (
    <span className="a-tile a-tile--round">
      <UserRound aria-hidden="true" />
    </span>
  );

/** Who wrote it. A member's name opens their page. */
const From = ({ m, children }: { m: Message; children: string }) =>
  m.user ? (
    <Who user={m.user}>{children}</Who>
  ) : (
    <div className="a-who">
      <Photo m={m} />
      <span className="a-row__text">
        <b>Visitor</b>
        <span>{children}</span>
      </span>
    </div>
  );

function Kind({ m }: { m: Message }) {
  const { label, variant, Icon } = KINDS[m.kind];
  return (
    <Badge variant={variant}>
      <Icon />
      {label}
    </Badge>
  );
}

const Seen = ({ m }: { m: Message }) =>
  m.seenAt ? (
    <Badge variant="solved">
      <CheckCheck />
      Seen
    </Badge>
  ) : (
    <Badge>
      <Clock />
      Not seen yet
    </Badge>
  );

const When = ({ m }: { m: Message }) => (
  <p className="t-sm t-muted">
    {at(m.createdAt)}
    {m.page && (
      <>
        , from{" "}
        <Link
          href={m.page}
          className="text-ink [overflow-wrap:anywhere] hover:text-accent-ink"
        >
          {m.page}
        </Link>
      </>
    )}
  </p>
);

const mailTo = (m: Message) =>
  !m.user && m.email ? (
    <a href={mailHref(m, m.email)} className="u-btn">
      <Mail aria-hidden="true" />
      Email
    </a>
  ) : null;

/** Every message as a card; with one open, the list beside it and the reply. */
export default function FeedbackPage() {
  const asked = useSearchParams();
  const openId = asked.get("message");
  const [done, setDone] = useState<"0" | "1">(
    asked.get("done") === "1" ? "1" : "0",
  );
  const [current, setCurrent] = useState(
    Math.max(1, Math.floor(Number(asked.get("page"))) || 1),
  );
  const page = useAdmin<FeedbackData>(
    `feedback?done=${done}&limit=${PAGE}&offset=${(current - 1) * PAGE}`,
    60_000,
  );
  const { busy, act } = useAct();
  const [question, setQuestion] = useState<Question | null>(null);

  /** The open message is in the address, with the list it is in: Back closes
   *  it, a reload keeps it. */
  const go = (id: string | null) =>
    window.history.pushState(
      null,
      "",
      id
        ? `?message=${id}&done=${done}&page=${current}`
        : window.location.pathname,
    );
  // Kept here too: one that leaves this list while it is being answered (done
  // by another admin, pushed to the next page) must not take the words along.
  const [held, setHeld] = useState<Message | null>(null);
  const listed = page.data?.messages.find((m) => m._id === openId);
  if (listed && listed !== held) setHeld(listed);
  const open = listed ?? (held?._id === openId ? held : null);
  const shownId = open?._id;

  // Opening brings the message into view and the cursor to the reply, except
  // on a small screen, where the keyboard would cover what is to be read.
  // Closing goes back to the card it was opened from.
  const desk = useRef<HTMLElement>(null);
  const before = useRef<string | undefined>(undefined);
  useEffect(() => {
    const last = before.current;
    before.current = shownId;
    if (shownId) {
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      if (!last || !wide) window.scrollTo({ top: 0 });
      const box = wide && desk.current?.querySelector("textarea");
      (box || desk.current)?.focus({ preventScroll: true });
    } else if (last) document.getElementById(`open-${last}`)?.focus();
  }, [shownId]);

  const mark = async (m: Message) => {
    const worked = await act(
      m._id,
      () => apiClient.patch(`/api/admin/feedback/${m._id}`, { done: !m.done }),
      m.done ? "It waits for an answer again." : "Marked as done.",
      "The message did not change.",
    );
    if (!worked) return;
    if (openId === m._id) go(null);
    await page.mutate();
  };
  const reply = async (m: Message, text: string) => {
    const worked = await act(
      m._id,
      () =>
        apiClient.put<{ first: boolean }>(
          `/api/admin/feedback/${m._id}/reply`,
          {
            reply: text,
          },
        ),
      ({ first }) =>
        first
          ? {
              title: "Reply sent",
              description: `${nameIn(m)} sees it on the bell.`,
            }
          : {
              title: "Reply changed",
              description: `${nameIn(m)} is not told about the change.`,
            },
      "The reply was not sent.",
    );
    if (worked) {
      go(null);
      await page.mutate();
    }
    return worked;
  };
  const remove = (m: Message) =>
    setQuestion({
      title: "Delete this message?",
      body: `The message from ${m.user ? nameOf(m.user) : (m.email ?? "a visitor")}${m.reply ? " and your reply to it are" : " is"} gone for good. To keep it out of the way, mark it as done instead.`,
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
        if (!worked) return;
        if (openId === m._id) go(null);
        await page.mutate();
      },
    });

  const doneButton = (m: Message) => (
    <Button
      variant="outline"
      disabled={busy === m._id}
      onClick={() => void mark(m)}
    >
      {m.done ? <RotateCcw /> : <Check />}
      {m.done ? "Open again" : "Mark as done"}
    </Button>
  );
  const bin = (m: Message) => (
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
  );

  const card = (m: Message) => (
    <li key={m._id} className="a-card">
      <div className="a-card__top a-card__top--mail">
        <From m={m}>
          {m.user
            ? "Member"
            : m.email
              ? "No account, left an email"
              : "No account, no email"}
        </From>
        <Kind m={m} />
      </div>
      {/* plain text, typed by anyone */}
      <p className="a-text a-text--cut">{m.message}</p>
      <When m={m} />
      {m.reply && (
        <div className="a-answer">
          <div>
            <b>Your reply</b>
            <Seen m={m} />
          </div>
          <p>{firstLine(m.reply)}</p>
        </div>
      )}
      <div className="a-card__foot a-card__foot--mail">
        {m.user ? (
          <Button id={`open-${m._id}`} onClick={() => go(m._id)}>
            {m.reply ? <Pencil /> : <Reply />}
            {m.reply ? "Edit reply" : "Reply"}
          </Button>
        ) : (
          mailTo(m)
        )}
        {doneButton(m)}
        {bin(m)}
      </div>
    </li>
  );

  const item = (m: Message) => (
    <li key={m._id}>
      <button
        type="button"
        className="a-item"
        aria-current={m._id === openId || undefined}
        onClick={() => m._id !== openId && go(m._id)}
      >
        <Photo m={m} />
        <span className="a-item__text">
          <b>{nameIn(m)}</b>
          <span>{m.message}</span>
        </span>
        <span className="a-item__side">
          <Kind m={m} />
          <small>{at(m.createdAt)}</small>
        </span>
      </button>
    </li>
  );

  const answer = (m: Message) => (
    <section
      ref={desk}
      tabIndex={-1}
      aria-label={`Message from ${nameIn(m)}`}
      className="u-panel a-desk__main"
    >
      <div className="a-desk__head">
        <From m={m}>
          {m.user
            ? (m.user.email ?? "No email on file")
            : (m.email ?? "Left no email")}
        </From>
        <div className="a-desk__act">
          {doneButton(m)}
          {bin(m)}
        </div>
      </div>
      <div className="a-said">
        <div>
          <Kind m={m} />
          <When m={m} />
        </div>
        <p className="a-text">{m.message}</p>
      </div>
      {m.user ? (
        <>
          {m.reply && m.repliedAt && (
            <p className="a-desk__sent">
              <span className="t-sm t-muted">Answered {at(m.repliedAt)}</span>
              <Seen m={m} />
            </p>
          )}
          <ReplyEditor
            key={m._id}
            id={m._id}
            sent={m.reply ?? null}
            busy={busy === m._id}
            onSend={(text) => reply(m, text)}
          />
        </>
      ) : (
        <div className="a-desk__mail">
          <p className="t-muted">
            {m.email
              ? "A visitor has no account to read a reply in. Answer this one by email."
              : "A visitor who left no email. There is no way to answer this one."}
          </p>
          {mailTo(m)}
        </div>
      )}
    </section>
  );

  return (
    <>
      <AdminHead />
      <Load from={page} what="messages">
        {({ messages, open: waiting, closed }) => {
          const pager = (
            <Pager
              page={current}
              pageSize={PAGE}
              total={done === "0" ? waiting : closed}
              stay={!!open}
              onPage={setCurrent}
            />
          );
          return (
            <>
              <div
                className="a-bar a-bar--mail"
                data-open={!!open || undefined}
              >
                <Chips
                  label="Show"
                  options={[
                    ["0", "Waiting", waiting],
                    ["1", "Done", closed],
                  ]}
                  value={done}
                  onChange={(next) => {
                    setDone(next);
                    setCurrent(1);
                    if (openId) go(null);
                  }}
                />
                {open && (
                  <Button variant="outline" onClick={() => go(null)}>
                    <LayoutGrid />
                    All messages
                  </Button>
                )}
              </div>
              {open ? (
                <div className="a-desk">
                  <div className="a-desk__list">
                    <ul data-busy={page.busy || undefined}>
                      {messages.map(item)}
                    </ul>
                    {pager}
                  </div>
                  {answer(open)}
                </div>
              ) : messages.length ? (
                <ul
                  className="a-cards a-cards--wide"
                  data-busy={page.busy || undefined}
                >
                  {messages.map(card)}
                </ul>
              ) : (
                <AdminState
                  title={
                    done === "0" ? "Nothing to answer" : "Nothing done yet"
                  }
                  description="Messages come from the contact page and from Report a bug in every menu."
                />
              )}
              {!open && pager}
            </>
          );
        }}
      </Load>
      <Ask question={question} onClose={() => setQuestion(null)} />
    </>
  );
}
