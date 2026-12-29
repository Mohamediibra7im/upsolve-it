import { JUDGE_NAME, fetchProblem, problemId } from "@/lib/catalog";
import { RANK_HEX, ogImage } from "@/lib/og";
import { rankKey } from "@/utils/rank";

export const alt = "A problem in the Upsolve It editor";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ judge: string; contestId: string; index: string }>;
}) {
  const problem = await fetchProblem(await params).catch(() => null);
  const key = rankKey(problem?.rating ?? 0);
  return ogImage({
    eyebrow: problem
      ? `${JUDGE_NAME[problem.judge]} ${problemId(problem)}`
      : "Problems",
    title: ["Solve it", "right here."],
    panel: {
      label: "In the editor",
      value: problem?.rating ? String(problem.rating) : "-",
      rows: [
        {
          slot: problem?.index ?? "A",
          name: problem?.name ?? "Any problem",
          state: key && RANK_HEX[key],
        },
        { slot: "1", name: "Read the statement" },
        { slot: "2", name: "Write your code" },
        { slot: "3", name: "Run it on the samples" },
      ],
    },
  });
}
