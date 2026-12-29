import getTrainingSubmissionStatus from "../getTrainingSubmissionStatus";

const asked: string[] = [];
jest.mock("@/services/codeforces/getSubmissions", () => ({
  __esModule: true,
  default: async () => ({ success: true, data: [] }),
}));
jest.mock("@/lib/apiClient", () => ({
  apiFetcher: async (url: string) => {
    asked.push(url);
    return { submissions: [] };
  },
}));

it("asks for the AtCoder submissions since the session started, not the whole history", async () => {
  const problem = { judge: "atcoder", contestId: "abc300", index: "A" };
  await getTrainingSubmissionStatus({} as any, [problem as any], 1_700_000_500);
  expect(asked).toEqual(["/api/atcoder/submissions?since=1700000"]);
});
