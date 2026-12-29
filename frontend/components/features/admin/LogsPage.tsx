"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAct, useAdmin } from "@/hooks/admin/useAdmin";
import { apiFetcher } from "@/lib/apiClient";
import { downloadCsv } from "@/lib/csv";
import { AdminHead } from "./AdminFrame";
import { AdminState } from "./AdminState";
import { EventRow, type LoggedEvent } from "./EventRow";
import { detailsOf, EVENT_AREAS, EVENTS, sentenceOf } from "./events";
import { Chips, Load, nameOf, Pager, plural, type Person } from "./parts";

type Log = LoggedEvent & { _id: string; performedBy: Person | null };
type LogsData = { logs: Log[]; total: number };

const PAGE = 30;
/** The most one file holds. */
const MAX_EXPORT = 5000;
const ALL = "all";

/** A day picked in a date field, as the start or the end of that local day. */
const dayEdge = (day: string, end: boolean) =>
  day ? new Date(`${day}T${end ? "23:59:59.999" : "00:00"}`).toISOString() : "";

export default function LogsPage() {
  const [area, setArea] = useState<(typeof EVENT_AREAS)[number][0]>("");
  const [action, setAction] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [typed, setTyped] = useState("");
  const [who, setWho] = useState("");
  const [current, setCurrent] = useState(1);
  const { busy, act } = useAct();
  // one request when typing stops, not one for each key
  useEffect(() => {
    const id = setTimeout(() => {
      setWho(typed.trim());
      setCurrent(1);
    }, 300);
    return () => clearTimeout(id);
  }, [typed]);
  const first =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setCurrent(1);
    };

  const path = (limit: number, offset: number) => {
    const query = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
    });
    const filters = {
      entity: area,
      action: action === ALL ? "" : action,
      performedByHandle: who,
      from: dayEdge(from, false),
      to: dayEdge(to, true),
    };
    for (const [key, value] of Object.entries(filters))
      if (value) query.set(key, value);
    return `logs?${query}`;
  };
  const page = useAdmin<LogsData>(path(PAGE, (current - 1) * PAGE));
  const filtered = !!(area || action !== ALL || who || from || to);

  const exportCsv = () =>
    act(
      "export",
      async () => {
        const all: Log[] = [];
        // the total comes from the first answer, so it matches these filters
        let want = MAX_EXPORT;
        while (all.length < want) {
          const res = await apiFetcher<LogsData>(
            `/api/admin/${path(200, all.length)}`,
          );
          want = Math.min(res.total, MAX_EXPORT);
          if (!res.logs.length) break;
          all.push(...res.logs);
        }
        downloadCsv(
          `upsolve-logs-${new Date().toISOString().slice(0, 10)}.csv`,
          [
            ["Time", "Who", "What", "Action", "Details"],
            ...all.map((log) => [
              log.createdAt,
              log.performedByHandle,
              sentenceOf(log.action, log.details),
              log.action,
              detailsOf(log.details),
            ]),
          ],
        );
        return all.length;
      },
      (count) => ({ title: `${plural(count, "event")} exported.` }),
      "The export did not finish.",
    );

  return (
    <>
      <AdminHead />
      <div className="a-bar">
        <Chips
          label="Area"
          options={EVENT_AREAS}
          value={area}
          onChange={(next) => {
            first(setArea)(next);
            setAction(ALL);
          }}
        />
      </div>
      <div className="a-bar">
        <div className="a-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            className="u-input"
            aria-label="Who did it"
            placeholder="Who did it"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </div>
        <label className="a-date">
          <span>From</span>
          <input
            type="date"
            className="u-input"
            value={from}
            max={to || undefined}
            onChange={(e) => first(setFrom)(e.target.value)}
          />
        </label>
        <label className="a-date">
          <span>To</span>
          <input
            type="date"
            className="u-input"
            value={to}
            min={from || undefined}
            onChange={(e) => first(setTo)(e.target.value)}
          />
        </label>
        <div className="a-bar__end">
          <Button
            variant="outline"
            className="h-11"
            disabled={!page.data?.total || busy === "export"}
            onClick={() => void exportCsv()}
          >
            <Download />
            {busy === "export" ? "Exporting…" : "Export"}
          </Button>
          <Select value={action} onValueChange={first(setAction)}>
            <SelectTrigger aria-label="What happened">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Everything</SelectItem>
              {Object.entries(EVENTS)
                .filter(([, event]) => !area || event.area === area)
                .map(([key, event]) => (
                  <SelectItem key={key} value={key}>
                    {event.label}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Load from={page} what="log">
        {({ logs, total }) =>
          logs.length ? (
            <>
              <ul
                className="a-rows a-rows--grid"
                data-busy={page.busy || undefined}
              >
                {logs.map((log) => (
                  <EventRow
                    key={log._id}
                    event={log}
                    actor={
                      log.performedBy ? (
                        // the account's name today, not the one of that day
                        <Link
                          href={`/admin/users/${log.performedBy._id}`}
                          className="hover:text-accent-ink"
                        >
                          {nameOf(log.performedBy)}
                        </Link>
                      ) : (
                        `${log.performedByHandle} (deleted)`
                      )
                    }
                  />
                ))}
              </ul>
              <Pager
                page={current}
                pageSize={PAGE}
                total={total}
                onPage={setCurrent}
              />
            </>
          ) : (
            <AdminState
              title={filtered ? "Nothing matches" : "Nothing logged yet"}
              description={
                filtered
                  ? "Try a longer period, or another kind of event."
                  : "Log-ins, changes and admin actions show up here."
              }
              action={
                filtered && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setArea("");
                      setAction(ALL);
                      setFrom("");
                      setTo("");
                      setTyped("");
                      setCurrent(1);
                    }}
                  >
                    Clear the filters
                  </Button>
                )
              }
            />
          )
        }
      </Load>
    </>
  );
}
