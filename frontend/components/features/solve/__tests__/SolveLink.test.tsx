import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import SolveLink from "../SolveLink";
import type { CatalogProblem } from "@/lib/catalog";

let auth: { user: object | null; isLoading: boolean };
jest.mock("@/hooks/auth", () => ({ useUser: () => auth }));

const problem: CatalogProblem = {
  judge: "atcoder",
  contestId: "agc081",
  index: "A",
  name: "Periodic Canopy",
  rating: 2900,
  tags: [],
  url: "https://atcoder.jp/contests/agc081/tasks/agc081_a",
};
/** Presses the link and says whether the browser was left to follow it. */
const press = (init?: MouseEventInit) => {
  render(
    <SolveLink problem={problem} href="/problems/atcoder/agc081/A">
      Solve here
    </SolveLink>,
  );
  const link = screen.getByRole("link", { name: "Solve here" });
  // jsdom cannot navigate: stop the click after the link has answered it
  let followed = false;
  const stop = (e: Event) => {
    followed = !e.defaultPrevented;
    e.preventDefault();
  };
  window.addEventListener("click", stop);
  fireEvent(link, createEvent.click(link, init));
  window.removeEventListener("click", stop);
  return followed;
};

describe("SolveLink", () => {
  it("keeps a visitor on the page and opens the way in", () => {
    auth = { user: null, isLoading: false };
    expect(press()).toBe(false);
    expect(
      screen.getByRole("dialog", { name: "Periodic Canopy" }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "Create an account" })
        .getAttribute("href"),
    ).toBe("/signup");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("leaves a new tab to the browser", () => {
    auth = { user: null, isLoading: false };
    expect(press({ ctrlKey: true })).toBe(true);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows a member no dialog", () => {
    auth = { user: {}, isLoading: false };
    press();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
