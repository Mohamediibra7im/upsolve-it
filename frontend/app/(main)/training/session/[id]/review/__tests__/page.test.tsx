import { render, screen, within } from "@testing-library/react";
import { apiClient } from "@/lib/apiClient";
import SessionReviewPage from "../page.client";

jest.mock("next/navigation", () => ({ useParams: () => ({ id: "s1" }) }));
jest.mock("@/lib/apiClient", () => ({ apiClient: { get: jest.fn() } }));
jest.mock("@/hooks/auth", () => ({ useUser: () => ({ user: null }) }));
let late: number | undefined;
let endTime = 0;
jest.mock("@/hooks/data", () => ({
  useHistory: () => ({ history: [{ _id: "s1", endTime }] }),
  useLateResults: () => late,
  useUpsolvedProblems: () => ({
    upsolvedProblems: [],
    addUpsolvedProblems: jest.fn(),
  }),
}));

const problem = (over: object) => ({
  rating: 1000,
  tags: [],
  solved: false,
  attempts: 0,
  timeSpentSeconds: 0,
  expectedTimeSeconds: 900,
  speedStatus: "unsolved",
  insightMessage: "",
  recommendation: "",
  ...over,
});

it("letters the problems as the session did, not as their judge does", async () => {
  jest.mocked(apiClient.get).mockResolvedValue({
    sessionId: "s1",
    summary: {
      totalProblems: 3,
      totalTimeSpent: 0,
      averageTimePerProblem: 0,
      performanceScore: 0,
    },
    problems: [
      problem({ problemId: "1", name: "One", contestId: 4, index: "A" }),
      problem({ problemId: "2", name: "Two", contestId: 1996, index: "E" }),
      problem({
        problemId: "3",
        name: "Three",
        judge: "atcoder",
        contestId: "abc300",
        index: "D",
        recommendation: "Try it again.",
      }),
    ],
  });
  render(<SessionReviewPage />);

  const set = await screen.findByRole("list", {
    name: "The problems in this session",
  });
  expect(
    within(set)
      .getAllByRole("listitem")
      .map((li) => li.querySelector(".u-prow__slot")?.textContent),
  ).toEqual(["A", "B", "C"]);
  expect(
    within(set).getByRole("button", { name: "Add to upsolve: B · Two" }),
  ).toBeTruthy();

  // the note about the third one keeps its letter, and says where it is from
  const notes = screen.getByRole("region", { name: "What to take from it" });
  expect(notes.querySelector(".u-prow__slot")?.textContent).toBe("C");
  expect(within(notes).getByText("ABC300 D")).toBeTruthy();
});

describe("an AtCoder problem whose accept has not reached us", () => {
  const answer = (solved: boolean) => ({
    sessionId: "s1",
    summary: {
      totalProblems: 1,
      totalTimeSpent: 0,
      averageTimePerProblem: 0,
      performanceScore: 0,
    },
    problems: [
      problem({
        problemId: "abc300_A",
        name: "Late",
        judge: "atcoder",
        contestId: "abc300",
        index: "A",
        solved,
      }),
    ],
  });
  const note = /AtCoder results can take several hours to reach us/;

  it("says so while it can still arrive, and shows the accept once it does", async () => {
    endTime = Date.now() - 60_000;
    late = undefined;
    jest.mocked(apiClient.get).mockResolvedValue(answer(false));
    const page = render(<SessionReviewPage />);
    expect(await screen.findByText("Unsolved")).toBeTruthy();
    expect(screen.getByText(note)).toBeTruthy();

    jest.mocked(apiClient.get).mockResolvedValue(answer(true));
    late = 1;
    page.rerender(<SessionReviewPage />);
    expect(await screen.findByText("Accepted")).toBeTruthy();
    expect(screen.queryByText(note)).toBeNull();
  });

  it("says nothing about a session from days ago", async () => {
    endTime = Date.now() - 3 * 86_400_000;
    jest.mocked(apiClient.get).mockResolvedValue(answer(false));
    render(<SessionReviewPage />);
    expect(await screen.findByText("Unsolved")).toBeTruthy();
    expect(screen.queryByText(note)).toBeNull();
  });
});
