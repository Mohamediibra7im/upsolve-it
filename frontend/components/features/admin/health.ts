import type { Judge } from "@/types/Contest";
import { plural, span } from "./parts";

type Failure = { at: string; message: string } | null;
export type Health = {
  now: string;
  since: string;
  database: { status: string; latency?: number };
  memoryMb: number;
  lists: Record<Judge, string | null>;
  mail: {
    configured: boolean;
    sent: number;
    failed: number;
    lastFailure: Failure;
  };
  runner: {
    configured: boolean;
    runs: number;
    failed: number;
    lastFailure: Failure;
  };
  statementsFailed: number;
};

const HOUR = 60 * 60 * 1000;
/** The server reads a judge's list again after 12 hours: twice that means the
 *  judge has not been answering. */
const OLD_LIST = 24 * HOUR;

/** Everything the site leans on, whether it works, and why we think so. The
 *  counts are kept in memory, so they start again with every restart. */
export function healthChecks(h: Health) {
  const now = Date.parse(h.now);
  const recent = (f: Failure) => !!f && now - Date.parse(f.at) < 24 * HOUR;
  const list = (judge: Judge, name: string) => {
    const at = h.lists[judge];
    const age = at ? now - Date.parse(at) : 0;
    return {
      key: judge,
      judge,
      name: `${name} problem list`,
      good: age < OLD_LIST,
      text: at
        ? `Read ${span(age)} ago`
        : "Not read since the last restart. It is read when someone needs it",
      error: undefined as string | undefined,
    };
  };
  const counted = (
    done: string,
    { configured, failed, lastFailure }: Health["mail"] | Health["runner"],
    missing: string,
  ) => {
    if (!configured) return { good: false, text: missing, error: undefined };
    const last =
      lastFailure && `last ${span(now - Date.parse(lastFailure.at))} ago`;
    return {
      good: !recent(lastFailure),
      text: failed
        ? `${done}, ${failed} failed, ${last}`
        : `${done}, none failed`,
      error: recent(lastFailure) ? lastFailure!.message : undefined,
    };
  };
  return [
    list("codeforces", "Codeforces"),
    list("atcoder", "AtCoder"),
    {
      key: "runner",
      name: "Code runner",
      ...counted(
        plural(h.runner.runs, "run"),
        h.runner,
        "No key is set, so nobody can run code on the site",
      ),
    },
    {
      key: "mail",
      name: "Email",
      ...counted(
        `${h.mail.sent.toLocaleString("en")} sent`,
        h.mail,
        "No mailbox is set, so no email leaves the site",
      ),
    },
    {
      key: "database",
      name: "Database",
      good: h.database.status === "up",
      text:
        h.database.status === "up"
          ? `Answers in ${h.database.latency ?? 0} ms`
          : "Does not answer",
      error: undefined,
    },
  ];
}
