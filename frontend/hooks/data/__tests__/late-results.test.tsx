import { act, renderHook, waitFor } from "@testing-library/react";
import { mutate } from "swr";
import { useHistory, useLateResults } from "@/hooks/data";

// The real SWR, and a server that counts what it is asked for.
const asked: string[] = [];
let account: any;
let found = 0;
const answer = async (url: string, options?: RequestInit) => {
  asked.push(`${options?.method ?? "GET"} ${url}`);
  return url === "/api/trainings" ? [] : { updated: found };
};
jest.mock("@/hooks/auth/useUser", () => ({
  __esModule: true,
  default: () => ({ user: account }),
}));
jest.mock("@/lib/apiClient", () => ({
  swrFetcher: (url: string) => answer(url),
  apiFetcher: (url: string, options: RequestInit) => answer(url, options),
}));
const RECHECK = "POST /api/training-sessions/recheck";
const page = () =>
  renderHook(() => ({ history: useHistory(), late: useLateResults() }));

beforeEach(async () => {
  // the app keeps one cache; each test starts with it empty
  await mutate(() => true, undefined);
  asked.length = 0;
  account = { _id: "1", links: { atcoder: "chokudai" } };
});

it("asks nothing for an account without an AtCoder username", async () => {
  account = { _id: "1", codeforcesHandle: "tourist", links: { atcoder: " " } };
  page();
  await waitFor(() => expect(asked).toEqual(["GET /api/trainings"]));
});

it("reads the history again when a late result changed a session, and only then", async () => {
  found = 2;
  const first = page();
  await waitFor(() => expect(first.result.current.late).toBe(2));
  await waitFor(() =>
    expect(asked.filter((a) => a === "GET /api/trainings")).toHaveLength(2),
  );
  // the next reviews page within the minute does not ask the server again
  first.unmount();
  const second = page();
  await waitFor(() => expect(second.result.current.history.isLoading).toBe(false));
  expect(asked.filter((a) => a === RECHECK)).toHaveLength(1);
});

it("answers something new each time it finds a late result, so an open page reads its session again", async () => {
  found = 1;
  const { result } = page();
  await waitFor(() => expect(result.current.late).toBeDefined());
  const askAgain = async () => {
    await act(async () => {
      await mutate("/api/training-sessions/recheck");
    });
    return result.current.late;
  };
  const first = result.current.late;
  const second = await askAgain();
  expect(second).not.toBe(first);

  found = 0;
  expect(await askAgain()).toBe(second);
});
