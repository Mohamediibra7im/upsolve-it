import { renderHook } from "@testing-library/react";
import useProblems from "../useProblems";

const user: any = { codeforcesHandle: "tourist", links: { atcoder: "chokudai" } };
let submissions: object | undefined;
const cf = { contestId: 4, index: "A", name: "CF", rating: 800, tags: [] };
const task = (index: string) => ({
  contestId: "abc300",
  index,
  name: `Task ${index}`,
  rating: 800,
  difficulty: 10,
  url: "",
});
jest.mock("swr", () => ({
  __esModule: true,
  default: (key: string) => ({
    data: {
      "codeforces-all-problems": [cf],
      "codeforces-solved-tourist": [],
      "/api/atcoder/problems": { problems: [task("A"), task("B")] },
      "/api/atcoder/submissions": submissions,
    }[key],
  }),
}));

const draw = () =>
  renderHook(() => useProblems(user))
    .result.current.getRandomProblemsFromRatings([800], [], null, null, 1)
    ?.map((p) => p.name);

it("draws nothing from AtCoder until it knows what was solved there", () => {
  submissions = undefined; // still loading, or it failed
  expect(draw()).toEqual(["CF"]);
});

it("then never draws a solved one", () => {
  submissions = {
    submissions: [
      { verdict: "OK", problem: { contestId: "abc300", index: "A" } },
    ],
  };
  for (let i = 0; i < 20; i++) expect(draw()).toEqual(["Task B"]);
});
