import useSWR from "swr";
import { useUser } from "@/hooks/auth";
import { apiClient, swrFetcher } from "@/lib/apiClient";

export type FeedbackReply = {
  _id: string;
  kind: "bug" | "idea" | "question";
  message: string;
  createdAt: string;
  /** Markdown. */
  reply: string;
  repliedAt: string;
  seenAt: string | null;
};

export const REPLIES_KEY = "/api/feedback/replies";

/** What we answered to the things this member wrote to us, newest first. */
export function useReplies() {
  const { user } = useUser();
  const { data, error, mutate } = useSWR<{ replies: FeedbackReply[] }>(
    user ? REPLIES_KEY : null,
    swrFetcher,
    { revalidateOnFocus: false, dedupingInterval: 30_000 },
  );
  const replies = data?.replies;

  /** Takes it off the bell at once; the server is told behind it. */
  const markSeen = async (id: string) => {
    await mutate(
      (now) =>
        now && {
          replies: now.replies.map((r) =>
            r._id === id && !r.seenAt
              ? { ...r, seenAt: new Date().toISOString() }
              : r,
          ),
        },
      { revalidate: false },
    );
    // not told: it counts as new again on the next visit, which is right
    await apiClient.post(`${REPLIES_KEY}/${id}/read`).catch(() => undefined);
  };

  return {
    replies,
    unseen: replies?.filter((r) => !r.seenAt).length ?? 0,
    failed: !!error && !data,
    refresh: () => mutate(),
    markSeen,
  };
}
