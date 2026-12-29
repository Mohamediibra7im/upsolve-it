import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import UpsolveRow, { sessionProblemKeys } from "../UpsolveRow";

const renderRow = (extra = {}, history: any[] = []) =>
  render(
    <UpsolveRow
      problem={
        {
          contestId: 1996,
          index: "D",
          name: "Fun",
          rating: 1500,
          tags: [],
          url: "https://codeforces.com/contest/1996/problem/D",
          solvedTime: null,
          ...extra,
        } as any
      }
      slot={1}
      sessionKeys={sessionProblemKeys(history)}
    />,
  );

const session = { problems: [{ contestId: 1996, index: "D" }] };
const atcoder = { judge: "atcoder", contestId: "abc300", index: "E" };

it.each([
  ["a session problem", { origin: "session" }, "From a training session"],
  [
    "a Codeforces contest problem",
    { origin: "contest" },
    "From a Codeforces contest",
  ],
  [
    "an AtCoder contest problem",
    { ...atcoder, origin: "contest" },
    "From an AtCoder contest",
  ],
  ["a pasted link", { source: "manual" }, "Added by you"],
])("says where %s came from", (_, extra, label) => {
  renderRow(extra);
  expect(screen.getByText(new RegExp(label))).toBeInTheDocument();
});

it("trusts the stored origin over the saved sessions", () => {
  renderRow({ origin: "contest" }, [session]);
  expect(screen.getByText(/From a Codeforces contest/)).toBeInTheDocument();
});

it("falls back to the saved sessions for a record without an origin", () => {
  const { unmount } = renderRow({}, [session]);
  expect(screen.getByText(/From a training session/)).toBeInTheDocument();
  unmount();

  renderRow(atcoder);
  expect(screen.getByText(/From an AtCoder contest/)).toBeInTheDocument();
});
