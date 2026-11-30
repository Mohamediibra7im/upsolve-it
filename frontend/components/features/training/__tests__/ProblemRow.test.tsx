import { render, screen } from "@testing-library/react";
import ProblemRow from "../trainer/ProblemRow";
import type { TrainingProblem } from "@/types/TrainingProblem";

const problem = {
  contestId: "arc134",
  judge: "atcoder",
  index: "A",
  name: "The Majority",
  rating: 1900,
  tags: [],
  url: "https://atcoder.jp/contests/arc134/tasks/arc134_a",
  solvedTime: null,
} as unknown as TrainingProblem;

it("leads with the rating and its rank, and says where the row opens", () => {
  render(<ProblemRow problem={problem} index={0} showRatings />);
  const row = screen.getByRole("link", {
    name: /opens on atcoder in a new tab/i,
  });
  expect(row.getAttribute("data-rank")).toBe("cm");
  expect(row.textContent).toContain("1900, estimated");
  expect(row.textContent).toContain("AtCoder ARC134 · Candidate Master");
  expect(row.querySelector("svg")).toBeNull();
});

it("gives nothing of the difficulty away when ratings are hidden", () => {
  render(<ProblemRow problem={problem} index={0} />);
  const row = screen.getByRole("link");
  expect(row.hasAttribute("data-rank")).toBe(false);
  expect(row.textContent).not.toMatch(/1900|master/i);
  expect(row.textContent).toContain("Rating hidden");
});
