"use client";

import Link from "next/link";
import { Check, Clock } from "lucide-react";
import { useUser } from "@/hooks/auth";
import useAtcoderMark from "@/hooks/data/useAtcoderMark";
import useSolvedProblems from "@/hooks/data/useSolvedProblems";
import type { CatalogProblem } from "@/lib/catalog";

/**
 * "Solved" on a problem the signed-in member solved, or that it waits for
 * AtCoder while there is only their word for it. Every row asks the same two
 * hooks, which read each judge once for all of them. With no answer from a
 * judge, its problems are not marked solved.
 */
export default function SolvedMark({
  problem,
}: {
  problem: Pick<CatalogProblem, "judge" | "contestId" | "index">;
}) {
  const { user } = useUser();
  const { solvedProblems } = useSolvedProblems(user);
  const { mark } = useAtcoderMark(problem);
  const isThis = (p: { contestId?: number | string; index: string }) =>
    String(p.contestId) === String(problem.contestId) &&
    p.index === problem.index;
  const solved =
    problem.judge === "atcoder"
      ? mark === "solved"
      : solvedProblems.some(isThis);
  if (mark === "waiting")
    return (
      <span
        className="u-badge u-badge--pending lg:px-[5px]"
        title="Solved, waiting for AtCoder"
      >
        <Clock aria-hidden="true" />
        {/* the row of a phone has room for one word beside the ID */}
        <span aria-hidden="true" className="lg:hidden">
          Waiting
        </span>
        <span className="sr-only">Solved, waiting for AtCoder</span>
      </span>
    );
  if (!solved) return null;
  return (
    <span className="u-badge u-badge--solved lg:px-[5px]" title="Solved">
      <Check aria-hidden="true" />
      <span className="lg:sr-only">Solved</span>
    </span>
  );
}

/** Why an AtCoder problem may miss its mark. Members only, like the marks. */
export function SolvedNote() {
  const { user } = useUser();
  if (!user) return null;
  return (
    <p className="t-sm t-muted pt-5">
      {user.links?.atcoder?.trim() ? (
        "A problem you just solved on AtCoder can take several hours to show as solved. To mark it now, open it and press “Check my result”."
      ) : (
        <>
          <Link href="/settings#settings-judges" className="t-link">
            Add your AtCoder username
          </Link>{" "}
          in Settings to see which AtCoder problems you solved.
        </>
      )}
    </p>
  );
}
