import { act, renderHook, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import useUser from "@/hooks/auth/useUser";
import { apiFetcher } from "@/lib/apiClient";
import type { User } from "@/types/User";

const replace = jest.fn();
const refresh = jest.fn();
const router = { replace, refresh };

jest.mock("next/navigation", () => ({ useRouter: () => router }));

const user: User = {
  _id: "test-user",
  username: "test_handle",
  email: null,
  emailVerified: false,
  atcoderVerified: false,
  codeforcesHandle: "test_handle",
  rating: 1500,
  avatar: "https://userpic.codeforces.org/no-avatar.jpg",
  rank: "specialist",
  maxRating: 1500,
  maxRank: "specialist",
  role: "user",
  isVerified: true,
};

function mountUser() {
  const cache = new Map();
  return renderHook(() => useUser(), {
    wrapper: ({ children }) => (
      <SWRConfig value={{ provider: () => cache }}>{children}</SWRConfig>
    ),
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  (localStorage.getItem as jest.Mock).mockReturnValue(JSON.stringify(user));
});

test("an expired session clears the user and replaces the route through Next.js", async () => {
  global.fetch = jest.fn(async (url) => {
    if (String(url).endsWith("/auth/logout")) return { ok: true, status: 201 };
    return { ok: false, status: 401 };
  }) as jest.Mock;
  const { result } = mountUser();
  await waitFor(() => expect(result.current.user).toEqual(user));

  await act(async () => {
    await expect(apiFetcher("/api/trainings")).rejects.toThrow("Session expired");
  });

  await waitFor(() => expect(result.current.user).toBeNull());
  expect(replace).toHaveBeenCalledWith("/");
  expect(refresh).toHaveBeenCalledTimes(1);
});

test("a temporary refresh network failure keeps the user on the current page", async () => {
  global.fetch = jest.fn(async (url) => {
    if (String(url).endsWith("/auth/refresh")) throw new TypeError("Network unavailable");
    return { ok: false, status: 401 };
  }) as jest.Mock;
  const { result } = mountUser();
  await waitFor(() => expect(result.current.user).toEqual(user));

  await act(async () => {
    await expect(apiFetcher("/api/trainings")).rejects.toThrow("did not answer");
  });

  expect(result.current.user).toEqual(user);
  expect(replace).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
});

// 429: many people behind one address. 500: the API is restarting in a deploy.
test.each([429, 500])("a refresh answered with %i keeps the user signed in", async (status) => {
  global.fetch = jest.fn(async (url) =>
    String(url).endsWith("/auth/refresh")
      ? { ok: false, status }
      : { ok: false, status: 401 },
  ) as jest.Mock;
  const { result } = mountUser();
  await waitFor(() => expect(result.current.user).toEqual(user));

  await act(async () => {
    await expect(apiFetcher("/api/trainings")).rejects.toThrow("did not answer");
  });

  expect(result.current.user).toEqual(user);
  expect(replace).not.toHaveBeenCalled();
  expect(global.fetch).not.toHaveBeenCalledWith("/api/auth/logout", expect.anything());
});

test("two tabs refreshing at once take turns, so neither is signed out", async () => {
  // The browser's lock: one holder at a time, shared by every tab.
  let last: Promise<unknown> = Promise.resolve();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: (_: string, run: () => Promise<unknown>) => (last = last.then(run)) },
  });
  // The server takes a refresh token once and gives the next one in a cookie.
  let cookie = 1;
  let valid = 1;
  let isFresh = false;
  global.fetch = jest.fn(async (url) => {
    if (!String(url).endsWith("/auth/refresh"))
      return isFresh ? { ok: true, status: 200, json: async () => "data" } : { ok: false, status: 401 };
    const sent = cookie;
    await new Promise((r) => setTimeout(r, 5));
    if (sent !== valid) return { ok: false, status: 401 };
    cookie = ++valid;
    isFresh = true;
    return { ok: true, status: 200, json: async () => ({}) };
  }) as jest.Mock;
  // Each tab has its own copy of the module.
  const tabs = [0, 1].map(() => {
    let tab!: typeof import("@/lib/apiClient");
    jest.isolateModules(() => (tab = require("@/lib/apiClient")));
    return tab;
  });

  const answers = await Promise.all(tabs.map((tab) => tab.apiFetcher("/api/trainings")));

  expect(answers).toEqual(["data", "data"]);
  Reflect.deleteProperty(navigator, "locks");
});
