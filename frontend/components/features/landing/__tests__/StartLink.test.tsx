import { render, screen } from "@testing-library/react";
import StartLink, { GuestOnly } from "@/components/features/landing/StartLink";

let user: { username: string } | null = null;
let isLoading = false;
jest.mock("@/hooks/auth", () => ({
  useUser: () => ({ user, isLoading }),
}));

const page = (
  <>
    <StartLink>Start practicing for free</StartLink>
    <GuestOnly>
      <a href="/login">Log in</a>
    </GuestOnly>
  </>
);
const links = () =>
  screen
    .getAllByRole("link")
    .map((a) => [a.textContent?.trim(), a.getAttribute("href")]);

describe("StartLink", () => {
  it("offers a visitor sign-up and log in", () => {
    user = null;
    render(page);
    expect(links()).toEqual([
      ["Start practicing for free", "/signup"],
      ["Log in", "/login"],
    ]);
  });

  it("offers a signed-in member a session, and no log in", () => {
    user = { username: "mona" };
    render(page);
    expect(links()).toEqual([["Start a session", "/training"]]);
  });

  it("keeps log in unseen until it is known who is looking", () => {
    user = null;
    isLoading = true;
    render(page);
    expect(screen.getByText("Log in").parentElement?.className).toContain(
      "invisible",
    );
  });
});
