import { useEffect, useSyncExternalStore } from "react";
import { useSWRConfig } from "swr";
import { REPLY_ARRIVED } from "@/components/features/feedback/replies";
import { apiFetcher, resolveApiUrl } from "@/lib/apiClient";
import { REPLIES_KEY } from "./useReplies";

type PresenceEvent = {
  type?: undefined;
  userId: string;
  online: boolean;
  lastSeenAt: string;
};
/** A room this person is in changed; what changed is read, not sent. */
type RoomEvent = { type: "room"; code: string };
/** We answered something this person wrote to us. */
type ReplyEvent = { type: "reply"; id: string };
type Row = { _id: string };

/** The lists that show who is online, and where each keeps its people. */
const LISTS = [
  ["/api/friends", "friends"],
  ["/api/admin/users?limit=0", "users"],
] as const;

const isRoom = (key: unknown) =>
  typeof key === "string" && key.startsWith("/api/rooms/");

let socketOpen = false;
const watchers = new Set<() => void>();
const setSocketOpen = (open: boolean) => {
  socketOpen = open;
  watchers.forEach((tell) => tell());
};

/** Whether changes are being pushed right now, so a page need not keep asking. */
export const useSocketOpen = () =>
  useSyncExternalStore(
    (tell) => {
      watchers.add(tell);
      return () => watchers.delete(tell);
    },
    () => socketOpen,
    () => false,
  );

/**
 * Keeps one socket open while someone is signed in. Holding it is what makes
 * them "online"; what arrives on it is friends (and, for an admin, everyone)
 * coming and going, which is written straight into the lists already loaded,
 * word that a room they are in changed, which reads that room again, and word
 * that we answered them.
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
        void mutate(isRoom);
        void mutate(REPLIES_KEY);
        setSocketOpen(true);
      };
      ws.onmessage = (message) => {
        const event = JSON.parse(message.data) as
          PresenceEvent | RoomEvent | ReplyEvent;
        if (event.type === "room") {
          void mutate(`/api/rooms/${event.code}`);
          return;
        }
        if (event.type === "reply") {
          void mutate(REPLIES_KEY);
          dispatchEvent(new CustomEvent(REPLY_ARRIVED, { detail: event.id }));
          return;
        }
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
        setSocketOpen(false);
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
      setSocketOpen(false);
      clearTimeout(timer);
      ws?.close();
    };
  }, [userId, mutate]);
}
