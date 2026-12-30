import useSWR from "swr";
import { useUser } from "@/hooks/auth";
import useAtcoderSubmissions from "@/hooks/data/useAtcoderSubmissions";
import { apiFetcher, swrFetcher } from "@/lib/apiClient";
import type { CatalogProblem } from "@/lib/catalog";

type Claims = { claims: { contestId: string; index: string }[] };
const KEY = "/api/atcoder/claims";

/**
 * How an AtCoder problem is marked for the signed-in member: "solved" once
 * their accept reached us, which can take hours, and "waiting" while there is
 * only their word for it. The word is for this mark alone: nothing that counts
 * reads it, and the server drops it after two days. `say` gives it or takes it
 * back. A Codeforces problem has no mark here and asks for nothing.
 */
export default function useAtcoderMark(
  problem: Pick<CatalogProblem, "judge" | "contestId" | "index">,
) {
  const { user } = useUser();
  const member = problem.judge === "atcoder" ? user : null;
  const submissions = useAtcoderSubmissions(member);
  const { data, mutate } = useSWR<Claims>(
    member?.links?.atcoder?.trim() ? KEY : null,
    swrFetcher,
    { revalidateOnFocus: false, dedupingInterval: 300_000 },
  );
  const isThis = (p: { contestId: string; index: string }) =>
    p.contestId === String(problem.contestId) && p.index === problem.index;

  const mark: "solved" | "waiting" | undefined = submissions?.some(
    (s) => s.verdict === "OK" && isThis(s.problem),
  )
    ? "solved"
    : data?.claims.some(isThis)
      ? "waiting"
      : undefined;
  const say = async (solved: boolean) => {
    const path = [problem.contestId, problem.index].map(encodeURIComponent);
    const now = await apiFetcher<Claims>(`${KEY}/${path.join("/")}`, {
      method: solved ? "PUT" : "DELETE",
    });
    await mutate(now, { revalidate: false });
  };
  return { mark, say };
}
