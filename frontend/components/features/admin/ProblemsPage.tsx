"use client";

import { useState } from "react";
import Link from "next/link";
import { Eraser } from "lucide-react";
import BrandIcon from "@/components/shared/BrandIcon";
import { Button } from "@/components/ui/button";
import { useAct, useAdmin } from "@/hooks/admin/useAdmin";
import { apiClient } from "@/lib/apiClient";
import { solveHref } from "@/lib/catalog";
import { JUDGE_NAMES, type Judge } from "@/types/Contest";
import { AdminHead } from "./AdminFrame";
import {
  Load,
  Paged,
  Panel,
  Period,
  plural,
  Quiet,
  Rating,
  Row,
  ago,
} from "./parts";

type Ref = { judge: Judge; contestId: number | string; index: string };
type Problem = Ref & {
  name: string;
  rating: number;
  url: string;
  shown: number;
  solved: number;
  failed: number;
  skipped: number;
};
type InsightsData = {
  days: number;
  problems: number;
  failed: Problem[];
  skipped: Problem[];
  unreadable: (Ref & { times: number; lastAt: string | number })[];
  statements: number;
};

const PERIODS = [
  [7, "7 days"],
  [30, "30 days"],
  [90, "90 days"],
] as const;
const keyOf = (p: Ref) => `${p.judge} ${p.contestId}${p.index}`;

export default function ProblemsPage() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const page = useAdmin<InsightsData>(`problems?days=${days}`);
  const { busy, act } = useAct();
  const clear = async ({ judge, contestId, index }: Ref) => {
    const problem = { judge, contestId, index };
    const worked = await act(
      keyOf(problem),
      () => apiClient.post("/api/admin/problems/clear-statement", problem),
      "The saved copy is gone. The next visitor loads it from the judge.",
      "The saved copy was not cleared.",
    );
    if (worked) await page.mutate();
  };

  const list = (problems: Problem[], by: "failed" | "skipped") =>
    problems.length ? (
      <Paged items={problems} size={12}>
        {(p) => (
          <Row
            key={keyOf(p)}
            title={
              <Link href={solveHref(p)} className="hover:text-accent-ink">
                {p.name}
              </Link>
            }
            text={
              <span className="flex flex-wrap items-center gap-x-3">
                <Rating rating={p.rating} />
                {by === "failed" ? "Tried, not solved" : "Not tried"} {p[by]} of{" "}
                {plural(p.shown, "time")}
              </span>
            }
          >
            <a
              href={p.url}
              target="_blank"
              rel="noreferrer"
              className="u-btn"
              aria-label={`${p.name} on ${JUDGE_NAMES[p.judge]}`}
            >
              <BrandIcon name={p.judge} />
              {p.contestId}
              {p.index}
            </a>
          </Row>
        )}
      </Paged>
    ) : (
      <Quiet>None in this period.</Quiet>
    );

  return (
    <>
      <AdminHead />
      <Load from={page} what="problems">
        {(data) => (
          <>
            <div className="a-bar">
              <p className="t-muted flex-1">
                {plural(data.problems, "problem")} came up in sessions of the
                last {data.days} days.
              </p>
              <Period options={PERIODS} value={days} onChange={setDays} />
            </div>
            <div className="a-flow" data-busy={page.busy || undefined}>
              <Panel title="Failed most" aside="Tried and never solved">
                {list(data.failed, "failed")}
              </Panel>
              <Panel title="Skipped most" aside="Never tried">
                {list(data.skipped, "skipped")}
              </Panel>
              <Panel
                title="Statements that would not load"
                aside={`Since the last restart. ${plural(data.statements, "statement")} saved`}
              >
                {data.unreadable.length ? (
                  <Paged items={data.unreadable}>
                    {(p) => (
                      <Row
                        key={keyOf(p)}
                        title={`${JUDGE_NAMES[p.judge]} ${p.contestId}${p.index}`}
                        text={`${plural(p.times, "time")}, last ${ago(p.lastAt)}`}
                      >
                        <Link href={solveHref(p)} className="u-btn">
                          Try it
                        </Link>
                        <Button
                          variant="outline"
                          disabled={busy === keyOf(p)}
                          onClick={() => void clear(p)}
                        >
                          <Eraser />
                          Clear saved copy
                        </Button>
                      </Row>
                    )}
                  </Paged>
                ) : (
                  <Quiet>Every statement loaded.</Quiet>
                )}
              </Panel>
            </div>
          </>
        )}
      </Load>
    </>
  );
}
