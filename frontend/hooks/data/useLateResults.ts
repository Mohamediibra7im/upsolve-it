import useSWR, { mutate } from "swr";
import useUser from "@/hooks/auth/useUser";
import { apiFetcher } from "@/lib/apiClient";

/** Sessions changed since the app was opened. */
let changed = 0;

/**
 * Has the server look for AtCoder accepts that reached us after their session
 * ended, and reads the history and the queue again when one did. Asks on
 * arriving and when the tab comes back, at most once a minute. The answer is
 * how many sessions changed since the app was opened, so it moves each time
 * one does; undefined until there is one.
 */
export default function useLateResults() {
  const { user } = useUser();
  const { data } = useSWR(
    user?.links?.atcoder?.trim() ? "/api/training-sessions/recheck" : null,
    async (url: string) => {
      const { updated } = await apiFetcher<{ updated: number }>(url, {
        method: "POST",
      });
      if (updated > 0)
        await Promise.all([mutate("/api/trainings"), mutate("/api/upsolve")]);
      return (changed += updated);
    },
    {
      dedupingInterval: 60_000,
      focusThrottleInterval: 60_000,
      // the next visit tries again
      shouldRetryOnError: false,
    },
  );
  return data;
}
