import { fireEvent, render, screen } from "@testing-library/react";
import MobileMenu from "../MobileMenu";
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
const publicLinks = [
  { href: "/problems", label: "Problems" },
  { href: "/faq", label: "FAQ" },
];
const memberLinks = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/upsolve", label: "Upsolve" },
  { href: "/friends", label: "Friends" },
];

const open = (props: Partial<React.ComponentProps<typeof MobileMenu>> = {}) => {
  render(
    <MobileMenu
      title="Pages"
      links={publicLinks}
      pathname="/problems"
      waiting={0}
      requests={0}
      syncing={false}
      onSync={jest.fn()}
      onLogout={jest.fn()}
      {...props}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
};
const labels = (group: string) =>
  [
    ...screen
      .getByRole("navigation", { name: group })
      .querySelectorAll("a, button"),
  ].map((item) => item.textContent);

describe("MobileMenu", () => {
  it("puts the pages and the account in one menu", () => {
    open({ user });
    expect(labels("Pages")).toEqual(["Problems", "FAQ"]);
    expect(labels("Account")).toEqual([
      "Profile",
      "Dashboard",
      "Settings",
      "Sync profile",
      "Report a bug",
      "Dark",
      "Light",
      "System",
    ]);
    expect(screen.getByRole("button", { name: "Sign out" })).toBeTruthy();
  });

  it("does not repeat a page in the account column", () => {
    open({ user, title: "Your training", links: memberLinks });
    expect(labels("Your training")).toContain("Dashboard");
    expect(labels("Account")).not.toContain("Dashboard");
  });

  it("shows Admin only to admins", () => {
    open({ user: { ...user, role: "admin" } as User });
    expect(labels("Account")).toContain("Admin");
  });

  it("gives a guest the pages and the two ways in, with no account column", () => {
    open();
    expect(labels("Pages")).toEqual(["Problems", "FAQ"]);
    expect(screen.queryByText("Sign out")).toBeNull();
    expect(screen.getByRole("link", { name: "Log in" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Get started" })).toBeTruthy();
  });

  it("marks the page you are on", () => {
    open({ user, current: "/problems" });
    const item = (name: string) => screen.getByRole("link", { name });
    expect(item("Problems").getAttribute("aria-current")).toBe("page");
    expect(item("FAQ").getAttribute("aria-current")).toBeNull();
  });

  it("says how many problems and friend requests are waiting", () => {
    open({ user, links: memberLinks, waiting: 3, requests: 12 });
    expect(screen.getByLabelText("3 in queue").textContent).toBe("3");
    expect(screen.getByLabelText("12 friend requests").textContent).toBe("9+");
  });

  it("closes when a page is chosen", () => {
    open({ user });
    const link = screen.getByRole("link", { name: "FAQ" });
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(link);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes when its handle is pulled down, not when it is brushed", () => {
    open({ user });
    const handle = screen.getByRole("button", { name: "Close menu" });
    const pull = (to: number) => {
      const from = [{ clientY: 100 }];
      fireEvent.touchStart(handle, { touches: from, changedTouches: from });
      fireEvent.touchEnd(handle, { changedTouches: [{ clientY: to }] });
    };
    pull(110);
    expect(screen.queryByRole("dialog")).not.toBeNull();
    pull(180);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("signs out", () => {
    const onLogout = jest.fn();
    open({ user, onLogout });
    fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });
});
