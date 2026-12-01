import { act, renderHook } from "@testing-library/react";
import { AUTO_CHECK_GAP_MS, useDailyAutoCheck, type Daily } from "../useDaily";

const posted: string[] = [];
let user: any;
let daily: Partial<Daily> | undefined;
let answer: Partial<Daily>;
jest.mock("@/hooks/auth/useUser", () => ({
  __esModule: true,
  default: () => ({ user }),
}));
jest.mock("swr", () => ({
  __esModule: true,
  default: () => ({ data: daily, mutate: jest.fn() }),
  mutate: jest.fn(),
}));
jest.mock("@/lib/apiClient", () => ({
  swrFetcher: jest.fn(),
  apiFetcher: async (url: string, options: RequestInit) => {
    posted.push(`${options.method} ${url}`);
    return answer;
  },
}));

const NOON = Date.parse("2026-12-01T12:00:00Z");
const open: Partial<Daily> = {
  today: "2026-12-01",
  day: "2026-12-01",
  done: false,
  current: 0,
  problems: [{} as never, {} as never],
  resetsAt: Date.parse("2026-12-02T00:00:00Z"),
};
const mount = async (onKept = jest.fn()) => {
  const hook = renderHook(() => useDailyAutoCheck(onKept));
  await act(async () => {});
  return { ...hook, onKept };
};

describe("useDailyAutoCheck", () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOON);
    // the test setup's localStorage keeps nothing: give it a memory here
    const store = new Map<string, string>();
    jest
      .mocked(localStorage.getItem)
      .mockImplementation((key) => store.get(key) ?? null);
    jest
      .mocked(localStorage.setItem)
      .mockImplementation((key, value) => void store.set(key, value));
    posted.length = 0;
    user = { codeforcesHandle: "tourist" };
    daily = open;
    answer = { ...open, done: false };
  });
  afterEach(() => jest.useRealTimers());

  it("asks the judges once on any page while today is not kept", async () => {
    await mount();
    expect(posted).toEqual(["POST /api/daily/check"]);
  });

  it("does not ask again for fifteen minutes, on this page or another", async () => {
    const first = await mount();
    first.unmount();
    // another page, a minute later
    jest.setSystemTime(NOON + 60_000);
    await mount();
    expect(posted).toHaveLength(1);

    // the same page left open: it asks again once the gap has passed
    await act(async () => {
      jest.advanceTimersByTime(AUTO_CHECK_GAP_MS);
    });
    expect(posted).toHaveLength(2);
  });

  it("tells the page when the check finds the day kept", async () => {
    answer = { ...open, done: true, current: 4 };
    const { onKept } = await mount();
    expect(onKept).toHaveBeenCalledWith(
      expect.objectContaining({ done: true, current: 4 }),
    );
  });

  it("asks nothing once today is kept, with no handle, or with no problems", async () => {
    daily = { ...open, done: true };
    await mount();
    daily = open;
    user = { codeforcesHandle: "", links: {} };
    await mount();
    user = { codeforcesHandle: "tourist" };
    daily = { ...open, problems: [] };
    await mount();
    daily = undefined; // still loading
    await mount();
    expect(posted).toEqual([]);
  });

  it("asks for an AtCoder handle alone too", async () => {
    user = { codeforcesHandle: "", links: { atcoder: "chokudai" } };
    await mount();
    expect(posted).toHaveLength(1);
  });

  it("stays quiet when the check fails", async () => {
    answer = undefined as never;
    const { onKept } = await mount();
    expect(onKept).not.toHaveBeenCalled();
  });
});
