import { render, screen } from "@testing-library/react";
import ProfileHero from "../ProfileHero";

it("shows the Codeforces rating of someone with a handle there", () => {
  render(
    <ProfileHero
      eyebrow=""
      person={{ codeforcesHandle: "tourist", rating: 1342 }}
    />,
  );
  const rating = screen.getByRole("region", { name: "Codeforces rating" });
  expect(rating.textContent).toContain("1342");
});

it("says nothing about Codeforces for an account with only AtCoder", () => {
  const { container } = render(
    <ProfileHero
      eyebrow=""
      person={{ username: "sara_ac", links: { atcoder: "sara_ac" } }}
    />,
  );
  expect(screen.getByRole("heading").textContent).toBe("sara_ac");
  expect(container.textContent).not.toMatch(/codeforces|unrated/i);
});
