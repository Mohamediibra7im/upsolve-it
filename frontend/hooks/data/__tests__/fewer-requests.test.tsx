import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import type { PropsWithChildren } from "react";
import useHistory from "../useHistory";
import useUpsolvedProblems, { useUpsolveWaiting } from "../useUpsolvedProblems";

// The real SWR, and a server that counts what it is asked for.
const asked: string[] = [];
let account: any;
let queue: object[] = [];
const answer = (url: string) => {
  asked.push(url);
  if (url === "/api/upsolve/waiting") return { waiting: 7 };
  if (url === "/api/upsolve") return { items: queue, dismissed: [] };
  if (url === "/api/upsolve/sync") return { added: 0, solved: 0, resolved: 0 };
  return url === "/api/trainings" ? [] : {};
};
jest.mock("@/hooks/auth/useUser", () => ({
  __esModule: true,
  default: () => ({ user: account }),
}));
jest.mock("@/lib/apiClient", () => ({
  swrFetcher: async (url: string) => answer(url),
  apiFetcher: async (url: string) => answer(url),
}));
const times = (url: string) => asked.filter((u) => u === url).length;

beforeEach(() => {
  asked.length = 0;
  queue = [];
  account = { _id: "1", codeforcesHandle: "tourist", links: {} };
  // the test setup's localStorage keeps nothing: give it a memory here
  const store = new Map<string, string>();
  jest
    .mocked(localStorage.getItem)
    .mockImplementation((key) => store.get(key) ?? null);
  jest
    .mocked(localStorage.setItem)
    .mockImplementation((key, value) => void store.set(key, value));
});
afterEach(() => jest.restoreAllMocks());

it("asks for the training history once while moving between pages", async () => {
  jest.useFakeTimers();
  const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
  const first = renderHook(() => useHistory());
  await wait(10_000);
  // the review page and the statistics page read the same list
  first.unmount();
  const second = renderHook(() => useHistory());
  await wait(10_000);
  expect(times("/api/trainings")).toBe(1);
  // a saved session is in the list at once
  await act(() => second.result.current.addTraining({ problems: [] } as any));
  await wait(0);
  expect(asked.slice(1)).toEqual(["/api/trainings", "/api/trainings"]);
  jest.useRealTimers();
});

it("shows the waiting count without the list, and follows the list when it changes", async () => {
  // the app's one cache, as in the page
  const wrapper = ({ children }: PropsWithChildren) => (
    <SWRConfig value={{}}>{children}</SWRConfig>
  );
  const bar = renderHook(() => useUpsolveWaiting(), { wrapper });
  await waitFor(() => expect(bar.result.current.waiting).toBe(7));
  expect(times("/api/upsolve")).toBe(0);

  const [a, b, solved] = ["A", "B", "C"].map((index) => ({
    contestId: 1,
    index,
    solvedTime: index === "C" ? 5 : null,
  }));
  queue = [a, b, solved];
  const page = renderHook(() => useUpsolvedProblems(), { wrapper });
  await waitFor(() => expect(bar.result.current.waiting).toBe(2));
  queue = [b, solved];
  await act(() => page.result.current.deleteUpsolvedProblem(a as any));
  await waitFor(() => expect(bar.result.current.waiting).toBe(1));
  // the list carries the number: nobody had to ask for it again
  expect(times("/api/upsolve/waiting")).toBe(1);
});

it("asks the judges by itself once in ten minutes, and always for the button", async () => {
  const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000_000);
  const { result, rerender } = renderHook(() => useUpsolvedProblems());
  const visit = () => act(() => result.current.autoSync());
  await visit();
  await visit();
  expect(times("/api/upsolve/sync")).toBe(1);

  await act(async () => void (await result.current.syncWithCodeforces()));
  expect(times("/api/upsolve/sync")).toBe(2);

  // a handle connected since then has not been read yet
  account = { ...account, links: { atcoder: "mona" } };
  rerender();
  await visit();
  expect(times("/api/upsolve/sync")).toBe(3);

  now.mockReturnValue(1_000_000_000 + 10 * 60_000);
  await visit();
  expect(times("/api/upsolve/sync")).toBe(4);
});
