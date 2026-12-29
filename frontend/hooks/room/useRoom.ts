import { useState } from "react";
import useSWR from "swr";
import { useSocketOpen } from "@/hooks/social/usePresence";
import { apiClient, apiFetcher } from "@/lib/apiClient";
import type { Room } from "@/types/Room";

// The room's times are the server's; knowing when an answer arrived is what
// lets a countdown run between two reads.
const stamped = (room: Room): Room => ({ ...room, receivedAt: Date.now() });

/** How often a room is read while its changes are pushed: a safety net. */
const PUSHED_MS = 20_000;
/** While a vote runs: someone going away changes its count, and no message says so. */
const VOTE_MS = 1500;

/**
 * A room, read again the moment the server says it changed: that is how
 * everyone in it sees who joined, when it starts and who has solved what.
 * Without the socket it is read every `everyMs` instead. Reading it is also
 * what keeps this person counted in a vote, so it goes on in a background tab.
 */
export function useRoom(code: string | null | undefined, everyMs = 4000) {
  const pushed = useSocketOpen();
  const [isVoting, setIsVoting] = useState(false);
  const { data, error, isLoading, mutate } = useSWR<Room>(
    code ? `/api/rooms/${code}` : null,
    (url: string) => apiFetcher<Room>(url).then(stamped),
    {
      // A number, not a function: a new function on every render would start
      // the wait again, and a page that renders each second would never read.
      refreshInterval: isVoting ? VOTE_MS : pushed ? PUSHED_MS : everyMs,
      refreshWhenHidden: true,
      dedupingInterval: 1000,
    },
  );
  if (Boolean(data?.endVote) !== isVoting) setIsVoting(!isVoting);
  const act = async (verb: "join" | "start" | "end-vote", body = {}) => {
    const next = stamped(
      await apiClient.post<Room>(`/api/rooms/${code}/${verb}`, body),
    );
    await mutate(next, { revalidate: false });
    return next;
  };
  return {
    room: data,
    error: error as Error | undefined,
    isLoading,
    /** Reads the room again now. */
    refresh: () => mutate(),
    join: () => act("join"),
    start: () => act("start"),
    /** Agree to end the room (calling the vote if none is running), or keep going. */
    vote: (agree: boolean) => act("end-vote", { agree }),
    leave: () => apiClient.post(`/api/rooms/${code}/leave`, {}),
  };
}

/** Tells the room what this person has solved and tried. Never throws. */
export const reportRoomProgress = (
  code: string,
  solved: string[],
  tried: string[],
) =>
  apiClient
    .post(`/api/rooms/${code}/progress`, { solved, tried })
    .catch(() => undefined);
