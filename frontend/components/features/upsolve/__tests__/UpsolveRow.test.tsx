import { render, screen } from "@testing-library/react";
import UpsolveRow, { sessionProblemKeys } from "../UpsolveRow";
import type { UpsolveProblem } from "../UpsolveRow";

const problem = (extra: Partial<UpsolveProblem>): UpsolveProblem => ({
  contestId: 1996,
  index: "D",
  name: "Fun",
  rating: 1500,
  tags: [],
  url: "https://codeforces.com/problemset/problem/1996/D",
  solvedTime: null,
  type: "PROGRAMMING",
  points: 0,
  problemsetName: "",
  ...extra,
});
const inASession = sessionProblemKeys([
  { problems: [problem({}), problem({ contestId: "abc300", index: "E" })] },
] as never);

/** The line under the name, for a queue whose sessions are the given ones. */
const line = (extra: Partial<UpsolveProblem>, sessions = new Set<string>()) => {
  const { unmount } = render(
    <UpsolveRow problem={problem(extra)} slot={1} sessionKeys={sessions} />,
  );
  const text = screen.getByText("Fun").parentElement!.textContent;
  unmount();
  return text;
};
const atcoder = { judge: "atcoder", contestId: "abc300", index: "E" } as const;

describe("where a queued problem came from", () => {
  it.each([
    [
      "a Codeforces contest",
      { origin: "contest" },
      "From a Codeforces contest",
    ],
    [
      "an AtCoder contest",
      { ...atcoder, origin: "contest" },
      "From an AtCoder contest",
    ],
    ["a pasted link", { source: "manual" }, "Added by you"],
    ["a session", { origin: "session" }, "From a training session"],
  ] as const)("names %s", (_, extra, label) => {
    expect(line(extra)).toContain(label);
  });

  it("keeps saying session when the session has been deleted", () => {
    expect(line({ origin: "session" }, new Set())).toContain(
      "From a training session",
    );
  });

  it("believes the record over the sessions: met in a contest first", () => {
    expect(line({ origin: "contest" }, inASession)).toContain(
      "From a Codeforces contest",
    );
  });

  it("reads an older record from the sessions, on either judge", () => {
    expect(line({}, inASession)).toContain("From a training session");
    expect(line({ contestId: 2000 }, inASession)).toContain(
      "From a Codeforces contest",
    );
    expect(line({ ...atcoder, index: "G" }, inASession)).toContain(
      "From an AtCoder contest",
    );
  });
});
