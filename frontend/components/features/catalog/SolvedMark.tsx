"use client";

import { Check } from "lucide-react";
import { useUser } from "@/hooks/auth";
import useSolvedProblems from "@/hooks/data/useSolvedProblems";
import type { CatalogProblem } from "@/lib/catalog";

/**
 * "Solved" on a Codeforces problem the signed-in member solved. Every row asks
 * the same hook, which reads the list from Codeforces once for all of them.
 * With no answer from there, there is no mark.
 */
export default function SolvedMark({
  problem,
}: {
  problem: Pick<CatalogProblem, "judge" | "contestId" | "index">;
}) {
  const { user } = useUser();
  const { solvedProblems } = useSolvedProblems(user);
  if (
    problem.judge !== "codeforces" ||
    !solvedProblems.some(
      (p) =>
        String(p.contestId) === String(problem.contestId) &&
        p.index === problem.index,
    )
  )
    return null;
  return (
    <span className="u-badge u-badge--solved lg:px-[5px]" title="Solved">
      <Check aria-hidden="true" />
      <span className="lg:sr-only">Solved</span>
    </span>
  );
}

/** Why no AtCoder problem carries the mark. Members only, like the marks. */
export function SolvedNote() {
  const { user } = useUser();
  if (!user) return null;
  return (
    <p className="t-sm t-muted pt-5">
      Solved marks cover Codeforces only: AtCoder problems stay unmarked.
    </p>
  );
}
