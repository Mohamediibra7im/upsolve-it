import { Bug, CircleHelp, Lightbulb } from "lucide-react";

export const REPLY_KINDS = {
  bug: { label: "Your bug report", Icon: Bug },
  idea: { label: "Your idea", Icon: Lightbulb },
  question: { label: "Your question", Icon: CircleHelp },
} as const;

/** Said on the window by the live connection: an answer just arrived. */
export const REPLY_ARRIVED = "upsolve:reply-arrived";
const REPLY_OPEN = "upsolve:reply-open";

export const openReply = (id: string) =>
  dispatchEvent(new CustomEvent(REPLY_OPEN, { detail: id }));

/** Calls back with a reply's id; returns the way to stop. */
export const onReply = (
  what: "open" | "arrived",
  tell: (id: string) => void,
) => {
  const name = what === "open" ? REPLY_OPEN : REPLY_ARRIVED;
  const hear = (e: Event) => tell((e as CustomEvent<string>).detail);
  addEventListener(name, hear);
  return () => removeEventListener(name, hear);
};

/** The first line of a reply without its Markdown marks: for a list only. */
export const firstLine = (markdown: string) =>
  (markdown.split("\n").find((line) => /[\p{L}\p{N}]/u.test(line)) ?? "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*(?:#{1,6}|>|[-*+]|\d+\.)\s+/, "")
    .replace(/\*\*|__|~~|`/g, "")
    .replace(/(^|\W)[*_](\S(?:.*?\S)?)[*_](?=\W|$)/g, "$1$2")
    .trim();

/** "just now", "5 min", "3 h", then the day. */
export const when = (time: string, now = Date.now()) => {
  const minutes = Math.floor((now - Date.parse(time)) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`;
  const day = new Date(time);
  return day.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(day.getFullYear() !== new Date(now).getFullYear() && {
      year: "numeric",
    }),
  });
};

export const moment = (time: string) =>
  new Date(time).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
