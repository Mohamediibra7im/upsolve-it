import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { usePresence } from "@/hooks/social/usePresence";
import { useRoom } from "../useRoom";

const reads: string[] = [];
let endVote: object | null = null;
jest.mock("@/lib/apiClient", () => ({
  resolveApiUrl: (path: string) => path,
  apiClient: { post: jest.fn() },
  apiFetcher: async (url: string) => {
    reads.push(url);
    return { code: "abcd1234", status: "running", members: [], endVote };
  },
}));

class FakeSocket {
  static last: FakeSocket;
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (message: { data: string }) => void;
  close = jest.fn();
  constructor() {
    FakeSocket.last = this;
  }
}
const roomReads = () => reads.filter((u) => u === "/api/rooms/abcd1234").length;

/** A page in a room, with or without the socket the whole site holds. */
const openRoom = (userId?: string) =>
  renderHook(
    () => {
      usePresence(userId);
      return useRoom("abcd1234", 2000);
    },
    {
      wrapper: ({ children }) => (
        <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig>
      ),
    },
  );
const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  jest.useFakeTimers();
  global.WebSocket = FakeSocket as never;
  reads.length = 0;
  endVote = null;
});
afterEach(() => jest.useRealTimers());

it("reads the room again as soon as the server says it changed", async () => {
  const { unmount } = openRoom("me");
  await act(async () => FakeSocket.last.onopen?.());
  await pass(1500);
  const before = roomReads();

  await act(async () =>
    FakeSocket.last.onmessage?.({
      data: JSON.stringify({ type: "room", code: "abcd1234" }),
    }),
  );
  expect(roomReads()).toBe(before + 1);

  // another room's news is not this page's
  await act(async () =>
    FakeSocket.last.onmessage?.({
      data: JSON.stringify({ type: "room", code: "zzzz9999" }),
    }),
  );
  expect(roomReads()).toBe(before + 1);
  unmount();
});

it("asks rarely while changes are pushed, and at its own pace once they are not", async () => {
  const { unmount } = openRoom("me");
  await act(async () => FakeSocket.last.onopen?.());
  await pass(1500);
  const before = roomReads();
  await pass(10_000);
  expect(roomReads()).toBe(before);
  await pass(10_000);
  expect(roomReads()).toBe(before + 1);

  await act(async () => FakeSocket.last.onclose?.());
  const dropped = roomReads();
  await pass(2100);
  expect(roomReads()).toBeGreaterThan(dropped);
  unmount();
});

it("goes on reading with the socket blocked, in a page that renders every second", async () => {
  const { rerender, unmount } = openRoom();
  await pass(0);
  const before = roomReads();
  for (let second = 0; second < 9; second++) {
    await pass(1000);
    rerender();
  }
  expect(roomReads()).toBeGreaterThanOrEqual(before + 4);
  unmount();
});

it("reads faster while a vote to end is running", async () => {
  endVote = { by: "a", yes: ["a"], needed: 2 };
  const { result, unmount } = openRoom("me");
  await act(async () => FakeSocket.last.onopen?.());
  await pass(1500);
  await waitFor(() => expect(result.current.room?.endVote).toBeTruthy());
  const before = roomReads();
  await pass(6100);
  expect(roomReads()).toBeGreaterThanOrEqual(before + 3);
  unmount();
});
