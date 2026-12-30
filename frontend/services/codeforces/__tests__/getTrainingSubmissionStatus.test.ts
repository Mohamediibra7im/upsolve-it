import getTrainingSubmissionStatus from "../getTrainingSubmissionStatus";

const asked: string[] = [];
let codeforces: object;
let atcoder: object | Error;
jest.mock("@/services/codeforces/getSubmissions", () => ({
  __esModule: true,
  default: async () => {
    asked.push("codeforces");
    return codeforces;
  },
}));
jest.mock("@/lib/apiClient", () => ({
  apiFetcher: async (url: string) => {
    asked.push(url);
    if (atcoder instanceof Error) throw atcoder;
    return { submissions: atcoder };
  },
}));

const START = 1_700_000_500;
const task = { judge: "atcoder", contestId: "abc300", index: "A" };
const problem = { contestId: 4, index: "A" };
const accepted = (p: { contestId: number | string; index: string }) => ({
  creationTimeSeconds: START / 1000 + 60,
  verdict: "OK",
  problem: { contestId: p.contestId, index: p.index },
});
const read = (...problems: object[]) =>
  getTrainingSubmissionStatus({} as any, problems as any, START);

beforeEach(() => {
  asked.length = 0;
  codeforces = { success: true, data: [] };
  atcoder = [];
});

it("asks for the AtCoder submissions since the session started, not the whole history", async () => {
  await read(task);
  expect(asked).toEqual(["/api/atcoder/submissions?since=1700000"]);
});

it("reads an AtCoder result while Codeforces is down", async () => {
  codeforces = { success: false, error: "Codeforces is down" };
  atcoder = [accepted(task)];
  expect(await read(task)).toMatchObject({
    success: true,
    data: [{ problemId: "abc300_A", status: "AC" }],
  });
});

it("leaves AtCoder problems out when their results could not be read", async () => {
  codeforces = { success: true, data: [accepted(problem)] };
  atcoder = new Error("unreachable");
  const res = await read(problem, task);
  // no answer is not the same as no submission
  expect(res).toMatchObject({
    success: true,
    data: [{ problemId: "4_A", status: "AC" }],
  });
  expect(res.success && res.data).toHaveLength(1);
});

it("fails when nothing at all could be read", async () => {
  atcoder = new Error("unreachable");
  expect(await read(task)).toEqual({
    success: false,
    error: "AtCoder results could not be read. Try again in a minute.",
  });
});
