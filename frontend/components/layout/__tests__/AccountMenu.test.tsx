import { act, fireEvent, render, screen } from "@testing-library/react";
import AccountMenu from "../AccountMenu";
import type { Daily } from "@/hooks/data/useDaily";
import type { User } from "@/types/User";

const user = {
  _id: "1",
  username: "mona",
  codeforcesHandle: "mona_cf",
  rating: 1650,
  avatar: "",
  rank: "expert",
  role: "user",
} as User;

const show = (daily?: Daily) =>
  render(
    <AccountMenu
      user={user}
      pathname="/dashboard"
      admin={false}
      loading={false}
      waiting={2}
      daily={daily}
      syncing={false}
      onSync={jest.fn()}
      onLogout={jest.fn()}
    />,
  );
const trigger = () => screen.getByRole("button", { name: /account menu/i });
const pointer = { button: 0, ctrlKey: false, pointerType: "mouse" };

describe("AccountMenu", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows the name in its rank's colour, with no rank line under it", () => {
    show();
    const name = screen.getByText("mona");
    expect(name.dataset.rank).toBe("expert");
    // the rank is still said, as the name's title
    expect(name.title).toBe("Expert 1650");
    // nothing under the name: no rank words, no rating
    expect(trigger().textContent).not.toMatch(/expert|1650/i);
  });

  it("lights the days of the week that were kept", () => {
    const today = new Date().toISOString().slice(0, 10);
    show({ solvedDays: [today], done: true, current: 1 } as Daily);
    fireEvent.pointerDown(trigger(), pointer);
    act(() => jest.runOnlyPendingTimers());
    const days = [...document.querySelectorAll(".grid-cols-7 > i")];
    // `bg-accent` is the hover fill of menus here, not the mark
    expect(days.map((day) => day.classList.contains("bg-accent-ink"))).toEqual([
      ...Array(6).fill(false),
      true,
    ]);
  });

  it("leaves no focus on its button after a click outside closes it", () => {
    show();
    fireEvent.pointerDown(trigger(), pointer);
    act(() => jest.runOnlyPendingTimers());
    screen.getByText("Sign out");

    fireEvent.pointerDown(document.body, pointer);
    act(() => jest.runOnlyPendingTimers());
    expect(screen.queryByText("Sign out")).toBeNull();
    expect(document.activeElement).not.toBe(trigger());
  });

  it("gives the keyboard its focus back when Escape closes it", () => {
    show();
    fireEvent.pointerDown(trigger(), pointer);
    act(() => jest.runOnlyPendingTimers());

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    act(() => jest.runOnlyPendingTimers());
    expect(screen.queryByText("Sign out")).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });
});
