import type { ComponentProps, ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  formatTrainingModeLabel,
  normalizeTrainingMode,
} from "@/services/training/trainingModeLabel";
import { at, plural, Row, type Person } from "./parts";

export const modeName = (mode?: string | null) =>
  formatTrainingModeLabel(normalizeTrainingMode(mode));

export type SessionRow = {
  trainingMode?: string;
  startTime: number;
  endTime: number;
  status?: string;
  performance?: number;
  problems: number;
  solvedCount: number;
};

function State({ s }: { s: SessionRow }) {
  if (s.status === "active")
    return s.endTime > Date.now() ? (
      <Badge variant="solved">Running</Badge>
    ) : (
      <Badge variant="pending">Left open</Badge>
    );
  if (s.status === "abandoned") return <Badge variant="line">Given up</Badge>;
  return s.performance ? <>{s.performance}</> : null;
}

/** One session on one line: whose, what kind, how far, and how it ended. */
export function SessionText({
  session: s,
  user,
  text,
  pick,
  children,
}: {
  session: SessionRow;
  /** Names the person; without it the line starts with the mode. */
  user?: Person | null;
  text?: ReactNode;
  pick?: ComponentProps<typeof Row>["pick"];
  children?: ReactNode;
}) {
  const solved = `${s.solvedCount} of ${plural(s.problems, "problem")} solved`;
  return (
    <Row
      user={user}
      pick={pick}
      title={modeName(s.trainingMode)}
      text={
        text ?? (
          <>
            {at(s.startTime)}, {solved}
          </>
        )
      }
      side={(!text || s.status !== "active") && <State s={s} />}
    >
      {children}
    </Row>
  );
}
