import { act, renderHook, waitFor } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import useUser from "@/hooks/auth/useUser";

const router = { replace: jest.fn(), refresh: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => router }));

// The app stays open between two sign-ins, and so does what it has loaded.
test.each(["login", "register"] as const)(
  "%s drops what the account before it loaded",
  async (way) => {
    let owner = "first";
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({ user: { _id: owner, username: owner } }),
    })) as jest.Mock;
    (localStorage.getItem as jest.Mock).mockReturnValue(null);
    const cache = new Map();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SWRConfig value={{ provider: () => cache }}>{children}</SWRConfig>
    );
    const signIn = async (user: ReturnType<typeof useUser>) =>
      way === "login"
        ? user.login(owner, "secret")
        : user.register(owner, `${owner}@example.com`, "secret");
    const seen: unknown[] = [];
    const page = () =>
      renderHook(
        () => {
          const { data } = useSWR("/api/upsolve", async () => `${owner}'s`, {
            dedupingInterval: 300_000,
          });
          seen.push(data);
          return data;
        },
        { wrapper },
      );

    const { result } = renderHook(() => useUser(), { wrapper });
    await act(async () => void (await signIn(result.current)));
    const before = page();
    await waitFor(() => expect(before.result.current).toBe("first's"));
    before.unmount();
    await act(() => result.current.logout());

    owner = "second";
    await act(async () => void (await signIn(result.current)));
    expect(result.current.user?.username).toBe("second");
    seen.length = 0;
    const after = page();
    await waitFor(() => expect(after.result.current).toBe("second's"));
    expect(seen).not.toContain("first's");
  },
);
