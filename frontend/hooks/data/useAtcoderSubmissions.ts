import useSWR from "swr";
import { swrFetcher } from "@/lib/apiClient";
import type { User } from "@/types/User";

export type AtcoderSubmission = {
  verdict: string;
  problem: { contestId: string; index: string };
};

/**
 * Everything this person sent to AtCoder, read once for all who ask. Undefined
 * without an AtCoder username, and until there is an answer: not knowing is
 * not the same as nothing solved.
 */
export default function useAtcoderSubmissions(user: User | null | undefined) {
  const { data } = useSWR<{ submissions: AtcoderSubmission[] }>(
    user?.links?.atcoder?.trim() ? "/api/atcoder/submissions" : null,
    swrFetcher,
    { revalidateOnFocus: false, dedupingInterval: 300_000 },
  );
  return data?.submissions;
}
