import { fireEvent, render, screen } from "@testing-library/react";
import ProblemEditor from "../ProblemEditor";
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
const show = () =>
  render(<ProblemEditor problem={problem} back="/problems?min=800#results" />);
const member = { codeforcesHandle: "mona_cf" };

describe("ProblemEditor", () => {
  beforeEach(() => jest.clearAllMocks());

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
});
