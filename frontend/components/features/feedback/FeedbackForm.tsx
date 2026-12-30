"use client";

import { useId, useState } from "react";
import { usePathname } from "next/navigation";
import { CircleCheck } from "lucide-react";
import { FormError } from "@/components/features/auth";
import { Button } from "@/components/ui/button";
import { useUser } from "@/hooks/auth";
import { apiClient } from "@/lib/apiClient";
import { cn } from "@/lib/utils";

const MESSAGE_MAX = 2000;
const KINDS = [
  ["bug", "A bug", "What did you do, and what happened instead?"],
  ["idea", "An idea", "What would make training better for you?"],
  ["question", "A question", "What would you like to know?"],
] as const;

/** Writes to the people who run the site. The page it was opened on goes with
 *  the message; an address is asked for only when there is no account. */
export default function FeedbackForm() {
  const id = useId();
  const path = usePathname() ?? "";
  const { user } = useUser();
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("bug");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  if (sent)
    return (
      <div role="status" className="grid justify-items-start gap-3">
        <CircleCheck className="size-8 text-solved" aria-hidden="true" />
        <p className="t-h2">Thank you</p>
        <p className="t-muted">
          We read every message.{" "}
          {user
            ? "If it needs an answer, the bell at the top of the page shows it."
            : email && `If it needs an answer, it comes to ${email}.`}
        </p>
        <Button
          variant="outline"
          onClick={() => {
            setSent(false);
            setMessage("");
          }}
        >
          Write another
        </Button>
      </div>
    );

  return (
    <form
      className="grid gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        if (sending) return;
        if (!message.trim()) {
          setError("Write a message first.");
          document.getElementById(`${id}-message`)?.focus();
          return;
        }
        setSending(true);
        setError("");
        try {
          await apiClient.post("/api/feedback", {
            kind,
            message: message.trim(),
            // the API takes a plain path and nothing else
            page: /^\/(?!\/)[\w\-./~%:@]{0,199}$/.test(path) ? path : undefined,
            email: user ? undefined : email.trim() || undefined,
          });
          setSent(true);
        } catch (err) {
          setError(
            err instanceof Error
              ? err.message
              : "It was not sent. Try again in a minute.",
          );
        } finally {
          setSending(false);
        }
      }}
    >
      <div
        role="group"
        aria-label="What is it about?"
        className="grid grid-cols-3 gap-2"
      >
        {KINDS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={kind === key}
            onClick={() => setKind(key)}
            className={cn("u-btn px-2", kind === key && "u-btn--primary")}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="u-field">
        <span className="flex items-baseline justify-between gap-3">
          <label htmlFor={`${id}-message`}>Your message</label>
          <span className="u-hint t-num">
            {message.length} / {MESSAGE_MAX}
          </span>
        </span>
        <textarea
          id={`${id}-message`}
          className="u-input"
          rows={5}
          maxLength={MESSAGE_MAX}
          placeholder={KINDS.find(([key]) => key === kind)![2]}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      {!user && (
        <div className="u-field">
          <label htmlFor={`${id}-email`}>Your email (optional)</label>
          <input
            id={`${id}-email`}
            type="email"
            className="u-input"
            autoComplete="email"
            maxLength={254}
            placeholder="Only if you want an answer"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      )}
      {error && <FormError>{error}</FormError>}
      <Button type="submit" disabled={sending}>
        {sending ? "Sending…" : "Send"}
      </Button>
    </form>
  );
}
