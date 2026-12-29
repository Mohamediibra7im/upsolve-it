import Link from "next/link";
import { TrainingProblem } from "@/types/TrainingProblem";
import { rankKey, rankName } from "@/utils/rank";

/** The letter of a session's i-th problem: its place in the set, on any judge. */
export const slotOf = (i: number) =>
  i < 26 ? String.fromCharCode(65 + i) : String(i + 1);

/**
 * One problem of a generated set, before the session starts. Its rating
 * leads the row, on a rail in its rank's colour. With ratings hidden the
 * slot letter takes the rating's place and no colour shows, so nothing gives
 * the difficulty away. The whole row opens the problem on its judge.
 */
const ProblemRow = ({
  problem,
  index,
  showRatings,
}: {
  problem: TrainingProblem;
  index: number;
  showRatings?: boolean;
}) => {
  const slot = slotOf(index);
  const atcoder = problem.judge === "atcoder";

  return (
    <Link
      href={problem.url}
      target="_blank"
      rel="noopener noreferrer"
      className="u-setrow group"
      data-rank={showRatings ? rankKey(problem.rating) : undefined}
    >
      <span className="u-setrow__lead">
        {!showRatings ? (
          slot
        ) : atcoder ? (
          <span
            className="u-est"
            title="Estimated from its AtCoder difficulty, on the Codeforces scale"
          >
            {problem.rating}
            <span className="sr-only">, estimated</span>
          </span>
        ) : (
          problem.rating
        )}
      </span>
      <span className="grid min-w-0">
        <span className="u-prow__name group-hover:underline group-hover:underline-offset-[3px]">
          {problem.name}
        </span>
        <span className="u-prow__meta truncate">
          {showRatings ? (
            <>
              {atcoder ? "AtCoder" : "Contest"}{" "}
              <span className="t-num">
                {atcoder
                  ? String(problem.contestId).toUpperCase()
                  : problem.contestId}
              </span>
              {" · "}
              {rankName(problem.rating)}
            </>
          ) : (
            "Rating hidden"
          )}
        </span>
      </span>
      {showRatings && <span className="u-prow__slot">{slot}</span>}
      <span className="sr-only">
        Opens on {atcoder ? "AtCoder" : "Codeforces"} in a new tab
      </span>
    </Link>
  );
};

export default ProblemRow;
