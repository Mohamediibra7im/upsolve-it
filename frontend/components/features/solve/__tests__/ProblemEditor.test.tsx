import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import ProblemEditor from "../ProblemEditor";
import useAtcoderMark from "@/hooks/data/useAtcoderMark";
import type { CatalogProblem } from "@/lib/catalog";

let auth: { user: object | null; isLoading: boolean };
const toast = jest.fn();
const readStatus = jest.fn();
jest.mock("@/hooks/auth", () => ({ useUser: () => auth }));
jest.mock("@/components/providers/Toast", () => ({
  useToast: () => ({ toast }),
}));
jest.mock("@/components/layout/NavBar", () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock("@/services/codeforces/getTrainingSubmissionStatus", () => ({
  __esModule: true,
  default: (...args: unknown[]) => readStatus(...args),
}));
/** AtCoder as our server answers: accepts that arrived, and the member's word. */
let accepted: { contestId: string; index: string }[];
let claims: { contestId: string; index: string }[];
let refuse: string | null;
jest.mock("@/lib/apiClient", () => {
  const ask = async (url: string, init?: RequestInit) => {
    if (url === "/api/atcoder/submissions")
      return {
        submissions: accepted.map((problem) => ({ verdict: "OK", problem })),
      };
    if (refuse) throw new Error(refuse);
    const [contestId, index] = url
      .replace("/api/atcoder/claims", "")
      .split("/")
      .slice(1);
    if (init?.method === "PUT") claims = [...claims, { contestId, index }];
    if (init?.method === "DELETE") claims = [];
    return { claims };
  };
  return { swrFetcher: ask, apiFetcher: ask };
});
// what the page puts in the workspace's bar is all this page adds to it
jest.mock("next/dynamic", () => ({
  __esModule: true,
  default:
    () =>
    ({
      lead,
      session,
    }: {
      lead: React.ReactNode;
      session: React.ReactNode;
    }) => (
      <div data-testid="workspace">
        {lead}
        {session}
      </div>
    ),
}));

const problem: CatalogProblem = {
  judge: "codeforces",
  contestId: 4,
  index: "A",
  name: "Watermelon",
  rating: 800,
  tags: ["math"],
  url: "https://codeforces.com/problemset/problem/4/A",
};
const show = (shown = problem) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), errorRetryCount: 0 }}>
      <ProblemEditor problem={shown} back="/problems?min=800#results" />
    </SWRConfig>,
  );
const member = { codeforcesHandle: "mona_cf" };

describe("ProblemEditor", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    accepted = [];
    claims = [];
    refuse = null;
  });

  // the workspace's own requests answer a visitor with 401, which would end
  // in a trip to the home page
  it("gives a visitor the way in and never the workspace", () => {
    auth = { user: null, isLoading: false };
    show();
    expect(screen.queryByTestId("workspace")).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "Create an account" })
        .getAttribute("href"),
    ).toBe("/signup");
    expect(
      screen
        .getByRole("link", { name: "Or open it on Codeforces" })
        .getAttribute("href"),
    ).toBe(problem.url);
  });

  it("shows neither while it is not known who this is", () => {
    auth = { user: null, isLoading: true };
    show();
    expect(screen.queryByTestId("workspace")).toBeNull();
    expect(screen.queryByRole("link", { name: "Log in" })).toBeNull();
  });

  it("leaves for the list it was opened from", () => {
    auth = { user: member, isLoading: false };
    show();
    expect(
      screen.getByRole("link", { name: "Leave" }).getAttribute("href"),
    ).toBe("/problems?min=800#results");
  });

  it("marks the problem solved once the judge has the accept", async () => {
    auth = { user: member, isLoading: false };
    readStatus.mockResolvedValue({
      success: true,
      data: [{ problemId: "4_A", status: "AC" }],
    });
    show();
    expect(screen.queryByText("Solved")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Check my result" }));
    await screen.findByText("Solved");
    // any submission counts here, however old
    expect(readStatus.mock.calls[0][2]).toBe(0);
  });

  it("says which handle is missing instead of finding nothing", () => {
    auth = { user: { links: { atcoder: "mona" } }, isLoading: false };
    show();
    fireEvent.click(screen.getByRole("button", { name: "Check my result" }));
    expect(readStatus).not.toHaveBeenCalled();
    expect(toast.mock.calls[0][0].title).toMatch(/Codeforces handle/);
  });

  // AtCoder Problems was seen to need five hours to collect a submission
  describe("for an accept AtCoder Problems does not have yet", () => {
    const task: CatalogProblem = {
      ...problem,
      judge: "atcoder",
      contestId: "abc479",
    };
    const none = { problemId: "abc479_A", status: "none", attempts: 0 };
    const check = async (status: object) => {
      readStatus.mockResolvedValue({ success: true, data: [status] });
      fireEvent.click(screen.getByRole("button", { name: "Check my result" }));
      await screen.findByRole("button", { name: "Check my result" });
    };
    const word = () => screen.queryByRole("button", { name: "I got AC" });
    beforeEach(() => {
      auth = { user: { links: { atcoder: "mona" } }, isLoading: false };
    });

    it("takes the member's word, after a look at AtCoder, and gives it back", async () => {
      show(task);
      expect(word()).toBeNull();
      await check(none);
      expect(toast.mock.calls[0][0].description).toMatch(
        /can take several hours.*“I got AC”/,
      );

      fireEvent.click(await screen.findByRole("button", { name: "I got AC" }));
      await screen.findByText("Solved, waiting for AtCoder");
      expect(claims).toEqual([{ contestId: "abc479", index: "A" }]);

      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      await waitFor(() => expect(word()).toBeTruthy());
      expect(screen.queryByText("Solved, waiting for AtCoder")).toBeNull();
      expect(claims).toEqual([]);
    });

    // the newest thing AtCoder Problems has can be an older, failed try
    it("takes it over an earlier wrong answer", async () => {
      show(task);
      await check({ ...none, status: "WA", attempts: 1 });
      await screen.findByText("Not accepted");
      fireEvent.click(await screen.findByRole("button", { name: "I got AC" }));
      await screen.findByText("Solved, waiting for AtCoder");
      expect(screen.queryByText("Not accepted")).toBeNull();
    });

    // when AtCoder Problems is down the wait is longest
    it("takes it too when AtCoder could not be read", async () => {
      show(task);
      readStatus.mockResolvedValue({ success: false, error: "down" });
      fireEvent.click(screen.getByRole("button", { name: "Check my result" }));
      fireEvent.click(await screen.findByRole("button", { name: "I got AC" }));
      await screen.findByText("Solved, waiting for AtCoder");
    });

    it("still says so when the page is opened again", async () => {
      claims = [{ contestId: "abc479", index: "A" }];
      show(task);
      await screen.findByText("Solved, waiting for AtCoder");
    });

    it("is Solved, with nothing to press, once AtCoder has it", async () => {
      claims = [{ contestId: "abc479", index: "A" }];
      accepted = [{ contestId: "abc479", index: "A" }];
      show(task);
      await screen.findByText("Solved");
      expect(screen.queryByText("Solved, waiting for AtCoder")).toBeNull();
      expect(word()).toBeNull();
      expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    });

    // it keeps its answer for five minutes; without this the list says
    // "waiting" about a problem this page just called accepted
    it("tells the Problems list at once when a check finds the accept", async () => {
      claims = [{ contestId: "abc479", index: "A" }];
      const Row = () => <output>{useAtcoderMark(task).mark}</output>;
      render(
        <SWRConfig value={{ provider: () => new Map() }}>
          <Row />
          <ProblemEditor problem={task} back="/problems" />
        </SWRConfig>,
      );
      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toBe("waiting"),
      );
      accepted = [{ contestId: "abc479", index: "A" }];
      await check({ ...none, status: "AC" });
      await waitFor(() =>
        expect(screen.getByRole("status").textContent).toBe("solved"),
      );
    });

    it("says so when it could not be kept, and marks nothing", async () => {
      show(task);
      await check(none);
      refuse = "AtCoder has no such problem.";
      fireEvent.click(await screen.findByRole("button", { name: "I got AC" }));
      await waitFor(() =>
        expect(toast).toHaveBeenLastCalledWith(
          expect.objectContaining({
            variant: "destructive",
            description: "AtCoder has no such problem.",
          }),
        ),
      );
      expect(screen.queryByText("Solved, waiting for AtCoder")).toBeNull();
    });

    it("is not offered on Codeforces, which answers at once", async () => {
      auth = { user: member, isLoading: false };
      show();
      await check({ problemId: "4_A", status: "none", attempts: 0 });
      expect(word()).toBeNull();
    });
  });
});
