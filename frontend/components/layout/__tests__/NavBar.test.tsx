import { render, screen } from "@testing-library/react";
import NavBar from "../NavBar";

let auth: { user: object | null; isLoading: boolean };
jest.mock("next/navigation", () => ({ usePathname: () => "/problems" }));
jest.mock("@/hooks/auth", () => ({
  useUser: () => ({ ...auth, logout: jest.fn(), syncProfile: jest.fn() }),
}));
jest.mock("@/hooks/data", () => ({
  useUpsolvedProblems: () => ({ upsolvedProblems: [], isLoading: false }),
}));
jest.mock("@/hooks/data/useDaily", () => ({
  __esModule: true,
  default: () => ({ daily: undefined }),
}));
jest.mock("@/hooks/social", () => ({
  useFriendRequests: () => ({ incoming: [] }),
}));
jest.mock("@/components/providers/Toast", () => ({
  useToast: () => ({ toast: jest.fn() }),
}));
jest.mock("../DailyStreak", () => ({ __esModule: true, default: () => null }));

const bar = () =>
  screen.getByRole("navigation", { name: "Main navigation", hidden: true });
const labels = () =>
  [...bar().querySelectorAll("a")].map((link) => link.textContent);

describe("NavBar", () => {
  it("keeps a member's own pages on a public page", () => {
    auth = { user: { _id: "1", username: "mona" }, isLoading: false };
    render(<NavBar />);
    expect(labels()).toEqual([
      "Dashboard",
      "Training",
      "Upsolve",
      "Problems",
      "Contests",
      "Statistics",
      "Reviews",
      "Friends",
    ]);
  });

  it("gives a visitor the five pages that explain the site", () => {
    auth = { user: null, isLoading: false };
    render(<NavBar />);
    expect(labels()).toEqual([
      "Problems",
      "Contests",
      "Try it",
      "Modes",
      "How it works",
    ]);
  });

  it("shows no links until it is known who this is", () => {
    auth = { user: null, isLoading: true };
    render(<NavBar />);
    expect(bar().className).toMatch(/\binvisible\b/);
  });
});
