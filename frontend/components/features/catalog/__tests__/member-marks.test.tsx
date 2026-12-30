import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import { ToastProvider } from "@/components/providers/Toast";
import type { CatalogProblem } from "@/lib/catalog";
import QueueButton from "../QueueButton";
import SolvedMark, { SolvedNote } from "../SolvedMark";

let user: object | null;
jest.mock("@/hooks/auth", () => ({ useUser: () => ({ user }) }));
jest.mock("@/hooks/auth/useUser", () => ({
  __esModule: true,
  default: () => ({ user }),
}));
/** The queue as the server holds it, and every request the page makes. */
let queue: object[];
let refuse: string | null;
/** Results for "Dice Product 3", as our own API sends them; null when it fails. */
let atcoder: string[] | null;
/** AtCoder problems the member says they solved, as the server holds them. */
let claims: object[];
const asked: string[] = [];
jest.mock("@/lib/apiClient", () => {
  const ask = async (url: string, init?: RequestInit) => {
    asked.push(`${init?.method ?? "GET"} ${url}`);
    if (url === "/api/atcoder/submissions") {
      if (!atcoder) throw new Error("down");
      return {
        submissions: atcoder.map((verdict) => ({
          verdict,
          problem: { contestId: "abc300", index: "E" },
        })),
      };
    }
    if (url === "/api/atcoder/claims") return { claims };
    if (!init) return { items: queue, dismissed: [] };
    if (refuse) throw new Error(refuse);
    const problem = PROBLEMS.find(
      (p) => p.url === JSON.parse(String(init.body)).url,
    )!;
    queue = [...queue, problem];
    return { problem };
  };
  return { swrFetcher: ask, apiFetcher: ask };
});

const problem = (more: Partial<CatalogProblem>): CatalogProblem => ({
  judge: "codeforces",
  contestId: 1996,
  index: "E",
  name: "Decode",
  rating: 1600,
  tags: [],
  url: "https://codeforces.com/contest/1996/problem/E",
  ...more,
});
const PROBLEMS = [
  problem({}),
  problem({ index: "F", name: "Bomb", url: "https://codeforces.com/F" }),
  problem({
    judge: "atcoder",
    contestId: "abc300",
    name: "Dice Product 3",
    url: "https://atcoder.jp/contests/abc300/tasks/abc300_e",
  }),
];
const show = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), errorRetryCount: 0 }}>
      <ToastProvider>
        <ul>
          {PROBLEMS.map((p) => (
            <li key={p.url} aria-label={p.name}>
              <SolvedMark problem={p} />
              <QueueButton problem={p} />
            </li>
          ))}
        </ul>
        <SolvedNote />
      </ToastProvider>
    </SWRConfig>,
  );
const solvedRows = () =>
  screen
    .queryAllByText("Solved")
    .map((mark) => mark.closest("li")?.getAttribute("aria-label"));

const codeforces = jest.fn();
beforeEach(() => {
  user = { codeforcesHandle: "tourist" };
  queue = [];
  refuse = null;
  atcoder = [];
  claims = [];
  asked.length = 0;
  codeforces.mockReset().mockResolvedValue({
    json: async () => ({
      status: "OK",
      result: [
        { verdict: "OK", problem: { contestId: 1996, index: "E" } },
        { verdict: "WRONG_ANSWER", problem: { contestId: 1996, index: "F" } },
      ],
    }),
  });
  global.fetch = codeforces;
});

describe("solved marks", () => {
  it("mark what the member solved, from one read of Codeforces", async () => {
    show();
    await screen.findByText("Solved");
    expect(solvedRows()).toEqual(["Decode"]);
    expect(codeforces).toHaveBeenCalledTimes(1);
  });

  it("mark what the member solved on AtCoder too, from one read of it", async () => {
    user = { codeforcesHandle: "tourist", links: { atcoder: "tourist" } };
    atcoder = ["WRONG_ANSWER", "OK"];
    show();
    await waitFor(() =>
      expect(solvedRows()).toEqual(["Decode", "Dice Product 3"]),
    );
    expect(asked.filter((a) => a.includes("atcoder/submissions"))).toHaveLength(
      1,
    );
    expect(screen.getByText(/can take several hours to show/)).toBeTruthy();
  });

  it("say an AtCoder problem waits while there is only the member's word", async () => {
    user = { codeforcesHandle: "tourist", links: { atcoder: "tourist" } };
    claims = [{ contestId: "abc300", index: "E" }];
    show();
    const mark = await screen.findByText("Solved, waiting for AtCoder");
    expect(mark.closest("li")?.getAttribute("aria-label")).toBe(
      "Dice Product 3",
    );
    await waitFor(() => expect(solvedRows()).toEqual(["Decode"]));
  });

  it("still say so when AtCoder does not answer", async () => {
    user = { links: { atcoder: "tourist" } };
    claims = [{ contestId: "abc300", index: "E" }];
    atcoder = null;
    show();
    expect(await screen.findByText("Solved, waiting for AtCoder")).toBeTruthy();
  });

  it("stop waiting once AtCoder has the accept", async () => {
    user = { links: { atcoder: "tourist" } };
    claims = [{ contestId: "abc300", index: "E" }];
    atcoder = ["OK"];
    show();
    await waitFor(() => expect(solvedRows()).toEqual(["Dice Product 3"]));
    expect(screen.queryByText("Solved, waiting for AtCoder")).toBeNull();
  });

  it("are not there for an AtCoder problem only tried", async () => {
    user = { codeforcesHandle: "tourist", links: { atcoder: "tourist" } };
    atcoder = ["WRONG_ANSWER", "TESTING"];
    show();
    await screen.findByText("Solved");
    expect(solvedRows()).toEqual(["Decode"]);
  });

  it("stay on Codeforces problems when AtCoder does not answer", async () => {
    user = { codeforcesHandle: "tourist", links: { atcoder: "tourist" } };
    atcoder = null;
    show();
    await screen.findByText("Solved");
    expect(solvedRows()).toEqual(["Decode"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("need an AtCoder username, and say where to add it", async () => {
    show();
    await screen.findByText("Solved");
    expect(asked.some((a) => a.includes("atcoder"))).toBe(false);
    expect(
      screen
        .getByRole("link", { name: "Add your AtCoder username" })
        .getAttribute("href"),
    ).toBe("/settings#settings-judges");
  });

  it("are not there, with no error shown, when Codeforces does not answer", async () => {
    codeforces.mockRejectedValue(new Error("down"));
    show();
    await screen.findAllByRole("button", { name: /Add to queue/ });
    await waitFor(() => expect(codeforces).toHaveBeenCalled());
    expect(solvedRows()).toEqual([]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("ask Codeforces nothing for a member with AtCoder alone", async () => {
    user = { links: { atcoder: "tourist" } };
    show();
    await screen.findAllByRole("button", { name: /Add to queue/ });
    expect(codeforces).not.toHaveBeenCalled();
  });
});

describe("a visitor", () => {
  it("sees the plain list, and nothing is asked for", () => {
    user = null;
    show();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByText(/Solved/)).toBeNull();
    expect(codeforces).not.toHaveBeenCalled();
    expect(asked).toEqual([]);
  });
});

describe("the queue button", () => {
  const add = (name: string) =>
    screen.findByRole<HTMLButtonElement>("button", {
      name: `Add to queue: ${name}`,
    });
  const ready = async (name: string) => {
    const button = await add(name);
    await waitFor(() => expect(button.disabled).toBe(false));
    return button;
  };

  it("adds the problem by its link, once, and turns into the way to the queue", async () => {
    show();
    const button = await ready("Dice Product 3");
    expect(asked).toEqual(["GET /api/upsolve"]);
    button.focus();
    fireEvent.click(button);
    expect(button.disabled).toBe(true);
    fireEvent.click(button);

    const link = await screen.findByRole("link", {
      name: "In your queue: Dice Product 3",
    });
    expect(link.getAttribute("href")).toBe("/upsolve");
    expect(document.activeElement).toBe(link);
    expect(await screen.findByText("Added to your queue")).toBeTruthy();
    expect(asked.filter((a) => a.startsWith("POST"))).toEqual([
      "POST /api/upsolve/by-url",
    ]);
  });

  it("is not offered for a problem that is in the queue already", async () => {
    queue = [PROBLEMS[1]];
    show();
    await screen.findByRole("link", { name: "In your queue: Bomb" });
    expect(screen.getAllByRole("button")).toHaveLength(2);
  });

  it("shows the server's own message when the problem was not added", async () => {
    refuse = "That problem is already in your upsolve list.";
    show();
    const button = await ready("Decode");
    fireEvent.click(button);
    expect((await screen.findByRole("alert")).textContent).toContain(refuse);
    await waitFor(() => expect(button.disabled).toBe(false));
  });
});
