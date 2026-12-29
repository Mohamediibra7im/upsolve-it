"use client";

import {
  Database,
  ListChecks,
  Mail,
  RefreshCw,
  SquareTerminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAct, useAdmin } from "@/hooks/admin/useAdmin";
import { apiClient } from "@/lib/apiClient";
import { AdminHead } from "./AdminFrame";
import { healthChecks, type Health } from "./health";
import { at, GoodOrLook, Load, Num, Panel, Row, span } from "./parts";

const ICONS = {
  codeforces: ListChecks,
  atcoder: ListChecks,
  runner: SquareTerminal,
  mail: Mail,
  database: Database,
};

export default function HealthPage() {
  const page = useAdmin<Health>("health", 30_000);
  const { busy, act } = useAct();
  const readAgain = async (judge: string, name: string) => {
    const worked = await act(
      judge,
      () => apiClient.post("/api/admin/health/refresh", { judge }),
      `The ${name} was read again.`,
      `The ${name} was not read.`,
    );
    if (worked) await page.mutate();
  };

  return (
    <>
      <AdminHead />
      <Load from={page} what="checks">
        {(health) => (
          <div className="a-stack">
            <Panel
              title="Is everything running?"
              aside={`Checked ${at(health.now)}`}
            >
              <ul className="a-rows">
                {healthChecks(health).map((c) => (
                  <Row
                    key={c.key}
                    Icon={ICONS[c.key as keyof typeof ICONS]}
                    title={c.name}
                    text={
                      <>
                        {c.text}
                        {c.error && (
                          <span className="block text-failed">{c.error}</span>
                        )}
                      </>
                    }
                    side={<GoodOrLook good={c.good} />}
                  >
                    {"judge" in c && (
                      <Button
                        variant="outline"
                        disabled={!!busy}
                        onClick={() => void readAgain(c.key, c.name)}
                      >
                        <RefreshCw
                          className={busy === c.key ? "animate-spin" : ""}
                        />
                        {busy === c.key ? "Reading…" : "Read again"}
                      </Button>
                    )}
                  </Row>
                ))}
              </ul>
            </Panel>
            <div className="a-nums a-nums--row">
              <Num
                label="Running for"
                value={span(Date.parse(health.now) - Date.parse(health.since))}
              />
              <Num label="Memory" value={health.memoryMb} note="MB" />
              <Num label="Emails sent" value={health.mail.sent} />
              <Num label="Code runs" value={health.runner.runs} />
              <Num
                label="Statements that failed"
                value={health.statementsFailed}
              />
            </div>
            <p className="t-sm t-muted">
              Emails, code runs and statements are counted since the server last
              started, {at(health.since)}. A new version of the site starts them
              again.
            </p>
          </div>
        )}
      </Load>
    </>
  );
}
