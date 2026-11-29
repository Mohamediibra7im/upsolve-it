import { useEffect } from "react";
import { useSWRConfig } from "swr";
import { apiFetcher, resolveApiUrl } from "@/lib/apiClient";

type PresenceEvent = { userId: string; online: boolean; lastSeenAt: string };
type Row = { _id: string };

/** The lists that show who is online, and where each keeps its people. */
const LISTS = [
  ["/api/friends", "friends"],
  ["/api/admin/users?limit=0", "users"],
] as const;

/**
 * Keeps one socket open while someone is signed in. Holding it is what makes
 * them "online"; what arrives on it is friends (and, for an admin, everyone)
 * coming and going, which is written straight into the lists already loaded.
 */
export function usePresence(userId?: string) {
  const { mutate } = useSWRConfig();

  useEffect(() => {
    if (!userId) return;
    let ws: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    let stopped = false;

    const connect = () => {
      const url = new URL(resolveApiUrl("/api/presence"), location.href);
      url.protocol = url.protocol.replace("http", "ws");
      ws = new WebSocket(url);
      ws.onopen = () => {
        tries = 0;
        // whatever changed while there was no socket
        for (const [key] of LISTS) void mutate(key);
      };
      ws.onmessage = (message) => {
        const event = JSON.parse(message.data) as PresenceEvent;
        for (const [key, field] of LISTS)
          void mutate(
            key,
            (data?: Record<string, unknown>) =>
              data && {
                ...data,
                [field]: (data[field] as Row[] | undefined)?.map((row) =>
                  row._id === event.userId
                    ? {
                        ...row,
                        online: event.online,
                        lastSeenAt: event.lastSeenAt,
                      }
                    : row,
                ),
              },
            { revalidate: false },
          );
      };
      ws.onclose = () => {
        if (stopped) return;
        timer = setTimeout(
          async () => {
            // A socket cannot renew an expired session; an API call does,
            // and signs out if the session is really over.
            await apiFetcher("/api/friends/requests").catch(() => undefined);
            if (!stopped) connect();
          },
          Math.min(30_000, 1000 * 2 ** tries++),
        );
      };
    };
    connect();

    return () => {
      stopped = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [userId, mutate]);
}
