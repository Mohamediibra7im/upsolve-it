"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Trash2, TriangleAlert } from "lucide-react";
import UserAvatar from "@/components/shared/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHead } from "@/components/ui/kit";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/providers/Toast";
import { apiFetcher } from "@/lib/apiClient";
import {
  logsUrl,
  useAdminLogs,
  type AdminLogsResponse,
  type AuditLog,
  type LogFilters,
} from "@/hooks/admin/useAdminLogs";
import { AdminPager } from "./AdminPager";
import { AdminState, AdminRetry } from "./AdminState";
import { ago, downloadCsv } from "./csv";

/** Deletes read as failed; role, lock and cancel actions as pending; the rest is plain. */
function ActionBadge({ action }: { action: string }) {
  const label = action.replaceAll("_", " ");
  if (action.includes("DELETE"))
    return (
      <Badge variant="failed">
        <Trash2 />
        {label}
      </Badge>
    );
  if (/ROLE|LOCK|CANCEL|SIGN_OUT/.test(action))
    return (
      <Badge variant="pending">
        <TriangleAlert />
        {label}
      </Badge>
    );
  return <Badge>{label}</Badge>;
}

/** Every action the API writes to the log (backend: logAction calls), by area. */
const ACTIONS: Record<string, string[]> = {
  User: [
    "UPDATE_ROLE",
    "LOCK_USER",
    "UNLOCK_USER",
    "SIGN_OUT_USER",
    "DELETE_USER",
    "SYNC_RATING",
    "REGISTER",
    "LOGIN",
  ],
  Announcement: [
    "CREATE_ANNOUNCEMENT",
    "UPDATE_ANNOUNCEMENT",
    "PUBLISH_ANNOUNCEMENT",
    "UNPUBLISH_ANNOUNCEMENT",
    "DELETE_ANNOUNCEMENT",
  ],
  FriendRequest: [
    "FRIEND_REQUEST_SENT",
    "FRIEND_REQUEST_ACCEPTED",
    "FRIEND_REQUEST_DECLINED",
    "FRIEND_REQUEST_CANCELLED",
  ],
  Friendship: ["FRIEND_REQUEST_ACCEPTED", "FRIEND_REMOVED"],
};
const TABS: [string, string][] = [
  ["", "Everything"],
  ["User", "Accounts"],
  ["Announcement", "Announcements"],
  ["FriendRequest", "Friend requests"],
  ["Friendship", "Friendships"],
];
const ALL = "all";
const words = (action: string) => action.replaceAll("_", " ").toLowerCase();

/** Ids say nothing to a reader; the names logged beside them do. */
const readable = (details: Record<string, unknown> = {}) =>
  Object.entries(details).filter(
    ([key, value]) =>
      !/id$/i.test(key) && value !== undefined && value !== null,
  );

/** A day picked in a date field, as the start or the end of that local day. */
const dayEdge = (day: string, end: boolean) =>
  day ? new Date(`${day}T${end ? "23:59:59.999" : "00:00"}`).toISOString() : "";

export default function AdminLogsView() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [entity, setEntity] = useState("");
  const [action, setAction] = useState(ALL);
  const [fromDay, setFromDay] = useState("");
  const [toDay, setToDay] = useState("");
  const [handle, setHandle] = useState("");
  const [handleQuery, setHandleQuery] = useState("");
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();
  // one request when typing stops, not one per key
  useEffect(() => {
    const id = setTimeout(() => {
      setHandleQuery(handle.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(id);
  }, [handle]);

  const filters: LogFilters = {
    entity,
    action: action === ALL ? "" : action,
    performedByHandle: handleQuery,
    from: dayEdge(fromDay, false),
    to: dayEdge(toDay, true),
  };
  const { logs, total, isLoading, isError, mutate } = useAdminLogs(
    filters,
    pageSize,
    (page - 1) * pageSize,
  );
  const actions = entity
    ? ACTIONS[entity]
    : [...new Set(Object.values(ACTIONS).flat())];
  const reset =
    <T,>(set: (v: T) => void) =>
    (value: T) => {
      set(value);
      setPage(1);
    };

  /** Every matching entry, 200 at a time, up to 5000. */
  const exportCsv = async () => {
    setExporting(true);
    try {
      const all: AuditLog[] = [];
      // the total comes from the first page, so it matches these filters
      let want = 5000;
      while (all.length < want) {
        const res = await apiFetcher<AdminLogsResponse>(
          logsUrl(filters, 200, all.length),
        );
        want = Math.min(res.total, 5000);
        if (!res.logs.length) break;
        all.push(...res.logs);
      }
      downloadCsv(`upsolve-logs-${new Date().toISOString().slice(0, 10)}.csv`, [
        ["Time", "Action", "Who", "Entity", "Details"],
        ...all.map((log) => [
          log.createdAt,
          log.action,
          log.performedByHandle,
          log.entity,
          readable(log.details)
            .map(
              ([k, v]) =>
                `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`,
            )
            .join("; "),
        ]),
      ]);
    } catch (error) {
      toast({
        title: "The export did not finish.",
        description:
          error instanceof Error ? error.message : "Try again in a minute.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHead
        stats={[
          { label: "Events", value: isLoading ? "–" : total.toLocaleString() },
          { label: "Latest", value: isLoading ? "–" : ago(logs[0]?.createdAt) },
        ]}
        title="Logs"
        description="Everything that happened on the site, newest first: who did it, to what, and when."
      >
        <Button
          variant="outline"
          disabled={!total || exporting}
          onClick={() => void exportCsv()}
        >
          <Download />
          {exporting ? "Exporting…" : `Export ${Math.min(total, 5000)}`}
        </Button>
      </PageHead>

      <section aria-label="Logs">
        <div
          role="tablist"
          aria-label="Area"
          className="u-tabs overflow-y-hidden"
        >
          {TABS.map(([key, label]) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={entity === key}
              onClick={() => {
                reset(setEntity)(key);
                setAction(ALL);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-b border-line py-3">
          <Input
            type="search"
            aria-label="Filter by who acted"
            placeholder="Who acted, handle or username"
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            className="h-10 w-full sm:w-64"
          />
          <Select value={action} onValueChange={reset(setAction)}>
            <SelectTrigger
              aria-label="Filter by action"
              className="h-10 w-full sm:w-60"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All actions</SelectItem>
              {actions.map((a) => (
                <SelectItem key={a} value={a}>
                  {words(a)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <label className="t-sm t-muted flex items-center gap-2">
            From
            <input
              type="date"
              className="u-input h-10 w-auto"
              value={fromDay}
              max={toDay || undefined}
              onChange={(e) => reset(setFromDay)(e.target.value)}
            />
          </label>
          <label className="t-sm t-muted flex items-center gap-2">
            To
            <input
              type="date"
              className="u-input h-10 w-auto"
              value={toDay}
              min={fromDay || undefined}
              onChange={(e) => reset(setToDay)(e.target.value)}
            />
          </label>
          {(fromDay || toDay) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setFromDay("");
                setToDay("");
                setPage(1);
              }}
            >
              Any date
            </Button>
          )}
          <span className="t-sm t-num t-muted ml-auto">{total} events</span>
        </div>

        {isLoading ? (
          <AdminState tone="loading" title="Loading the log…" />
        ) : isError ? (
          <AdminState
            tone="error"
            title="The log did not load"
            description="The server did not answer. Try again in a minute."
            action={<AdminRetry onRetry={() => mutate()} />}
            className="border-0"
          />
        ) : logs.length === 0 ? (
          <AdminState
            title="Nothing logged here"
            description="Admin actions appear in this list. With a filter on, try a wider one."
            className="border-0"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="u-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Who</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const target =
                    log.details?.targetUsername ??
                    log.details?.targetHandle ??
                    log.details?.handle;
                  return (
                    <tr key={log._id}>
                      <td className="t-num whitespace-nowrap text-ink-muted">
                        {new Date(log.createdAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: false,
                        })}
                      </td>
                      <td>
                        <ActionBadge action={log.action} />
                      </td>
                      <td>
                        <Link
                          href={`/admin/users?q=${encodeURIComponent(log.performedByHandle)}`}
                          className="flex items-center gap-2 hover:underline"
                        >
                          <UserAvatar
                            {...log.performedBy}
                            codeforcesHandle={log.performedByHandle}
                            size={24}
                          />
                          <b className="whitespace-nowrap">
                            {log.performedByHandle}
                          </b>
                        </Link>
                      </td>
                      <td className="t-sm min-w-64">
                        {readable(log.details).map(([key, value]) => (
                          <span
                            key={key}
                            className="mr-4 inline-block break-all"
                          >
                            <span className="t-muted">{key}: </span>
                            {value === target && log.entity === "User" ? (
                              <Link
                                href={`/admin/users?q=${encodeURIComponent(String(value))}`}
                                className="t-num underline"
                              >
                                {String(value)}
                              </Link>
                            ) : (
                              <span className="t-num">
                                {typeof value === "object"
                                  ? JSON.stringify(value)
                                  : String(value)}
                              </span>
                            )}
                          </span>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <AdminPager
          page={page}
          totalPages={Math.max(1, Math.ceil(total / pageSize))}
          pageSize={pageSize}
          disabled={isLoading}
          onPage={setPage}
          onPageSize={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      </section>
    </>
  );
}
