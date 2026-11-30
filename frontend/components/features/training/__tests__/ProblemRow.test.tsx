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

it("is a link with no last cell until there is a verdict, and still says where it opens", () => {
  render(<ProblemRow problem={problem} index={0} showRatings />);
  const row = screen.getByRole("link", {
    name: /opens on atcoder in a new tab/i,
  });
  // slot, name, rating: nothing wraps onto a second line on a phone
  expect(row.children).toHaveLength(3);
  expect(row.querySelector("svg")).toBeNull();
});

it("keeps the lock on a problem that is not open yet", () => {
  const { container } = render(
    <ProblemRow problem={problem} index={0} startTime={Date.now()} locked />,
  );
  expect(container.querySelector(".u-prow")!.children).toHaveLength(4);
  expect(container.querySelector("svg")).not.toBeNull();
});
