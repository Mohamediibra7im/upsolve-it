import { act, renderHook, waitFor } from "@testing-library/react";
import useTraining from "../useTraining";
import type { SubmissionStatus } from "@/services/codeforces/getTrainingSubmissionStatus";
import { apiClient } from "@/lib/apiClient";

const account = { codeforcesHandle: "tourist", rating: 1500 };
let read: SubmissionStatus[] = [];
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/hooks/auth/useUser", () => ({
  __esModule: true,
  default: () => ({ user: account, isLoading: false }),
}));
jest.mock("../useProblems", () => ({
  __esModule: true,
  default: () => ({ isLoading: false }),
}));
jest.mock("@/hooks/data/useHistory", () => ({
  __esModule: true,
  default: () => ({ addTraining: jest.fn() }),
}));
jest.mock("@/services/codeforces/getTrainingSubmissionStatus", () => ({
  __esModule: true,
  default: async () => ({ success: true, data: read }),
}));
jest.mock("@/lib/apiClient", () => ({
  apiClient: { post: jest.fn(async () => ({})), get: jest.fn() },
}));
jest.mock("swr", () => ({ mutate: async () => undefined }));

it("keeps what it knew of a problem whose judge did not answer, and says the read was not complete", async () => {
  const training = {
    serverSessionId: "session",
    startTime: Date.now() - 60_000,
    endTime: Date.now() + 600_000,
    customRatings: {},
    performance: 0,
    problems: [
      { contestId: 4, index: "A", rating: 800 },
      { judge: "atcoder", contestId: "abc300", index: "A", rating: 800 },
    ],
  };
  jest
    .mocked(localStorage.getItem)
    .mockImplementation((key) =>
      key === "training-tracker-training" ? JSON.stringify(training) : null,
    );
  const { result } = renderHook(() => useTraining());
  await waitFor(() => expect(result.current.isTraining).toBe(true));
  const refresh = async () => {
    let complete: boolean | undefined;
    await act(async () => {
      complete = await result.current.refreshProblemStatus();
    });
    return complete;
  };

  read = [
    { problemId: "4_A", status: "none", attempts: 0 },
    { problemId: "abc300_A", status: "WA", attempts: 2 },
  ];
  expect(await refresh()).toBe(true);

  // AtCoder does not answer this time
  read = [{ problemId: "4_A", status: "AC", attempts: 0 }];
  expect(await refresh()).toBe(false);
  expect(
    result.current.submissionStatuses.map((s) => `${s.problemId} ${s.status}`),
  ).toEqual(["4_A AC", "abc300_A WA"]);
  const [, sent] = jest.mocked(apiClient.post).mock.calls.at(-1)!;
  expect((sent as any).problemUpdates["abc300_A"].attempts).toBe(2);
});
