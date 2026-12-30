import { User } from "@/types/User";
import { TrainingProblem } from "@/types/TrainingProblem";
import { CodeforcesSubmission } from "@/types/Codeforces";
import { SuccessResponse, ErrorResponse, Response } from "@/types/Response";
import getSubmissions from "@/services/codeforces/getSubmissions";
import { apiFetcher } from "@/lib/apiClient";

/** What both judges' submissions have in common, as far as a session reads them. */
type SessionSubmission = Pick<
  CodeforcesSubmission,
  "creationTimeSeconds" | "verdict"
> & { problem: { contestId?: number | string; index: string } };

export type SubmissionStatus = {
  problemId: string; // format: "contestId_index"
  status: "AC" | "WA" | "TESTING" | "none"; // AC = accepted, WA = unsuccessful, TESTING = in progress
  lastSubmissionTime?: number;
  /** Non-OK submissions before first OK after session start; if no OK, total non-ignored attempts */
  attempts?: number;
};

/**
 * Where each problem of a session stands with its judge. When AtCoder cannot
 * be read its problems are left out of the answer, because no answer is not
 * the same as no submission. It fails when nothing could be read.
 */
const getTrainingSubmissionStatus = async (
  user: User,
  problems: TrainingProblem[],
  trainingStartTime: number,
): Promise<Response<SubmissionStatus[]>> => {
  try {
    let submissions: SessionSubmission[] = [];
    if (problems.some((p) => p.judge !== "atcoder")) {
      const res = await getSubmissions(user);
      if (!res.success) {
        return ErrorResponse(res.error);
      }
      submissions = res.data;
    }

    // AtCoder submissions come through our own API in the same shape. If they
    // cannot be had, the Codeforces problems of the session are still checked.
    const atcoder = problems.some((p) => p.judge === "atcoder")
      ? await apiFetcher<{ submissions: SessionSubmission[] }>(
          `/api/atcoder/submissions?since=${Math.floor(trainingStartTime / 1000)}`,
        )
          .then((r) => r.submissions)
          .catch(() => null)
      : [];
    submissions = submissions.concat(atcoder ?? []);
    const readable = problems.filter((p) => atcoder || p.judge !== "atcoder");
    if (problems.length > 0 && readable.length === 0)
      return ErrorResponse(
        "AtCoder results could not be read. Try again in a minute.",
      );
    const submissionStatuses: SubmissionStatus[] = [];

    for (const problem of readable) {
      const problemId = `${problem.contestId}_${problem.index}`;

      // Filter submissions for this specific problem that happened during training
      const problemSubmissions = submissions
        .filter(
          (sub: SessionSubmission) =>
            sub.problem.contestId === problem.contestId &&
            sub.problem.index === problem.index &&
            sub.creationTimeSeconds * 1000 >= trainingStartTime, // Only submissions during training
        )
        .sort(
          (a: SessionSubmission, b: SessionSubmission) =>
            b.creationTimeSeconds - a.creationTimeSeconds, // Most recent first
        );

      if (problemSubmissions.length === 0) {
        submissionStatuses.push({
          problemId,
          status: "none",
          attempts: 0,
        });
        continue;
      }

      const chronological = [...problemSubmissions].sort(
        (a, b) => a.creationTimeSeconds - b.creationTimeSeconds,
      );

      // Check for AC first, as it's the final success state
      const acceptedSubmission = problemSubmissions.find(
        (sub: SessionSubmission) => sub.verdict === "OK",
      );

      if (acceptedSubmission) {
        const acIndex = chronological.findIndex((s) => s.verdict === "OK");
        const attempts =
          acIndex >= 0
            ? chronological.slice(0, acIndex).filter((s) => s.verdict !== "TESTING").length
            : 0;
        submissionStatuses.push({
          problemId,
          status: "AC",
          lastSubmissionTime: acceptedSubmission.creationTimeSeconds * 1000,
          attempts,
        });
        continue;
      }

      // If no AC, check if the latest submission is still being tested
      const latestSubmission = problemSubmissions[0];
      if (latestSubmission.verdict === "TESTING") {
        submissionStatuses.push({
          problemId,
          status: "TESTING",
          lastSubmissionTime: latestSubmission.creationTimeSeconds * 1000,
          attempts: chronological.filter((s) => s.verdict !== "TESTING").length,
        });
        continue;
      }

      // If not AC and not testing, it's a wrong answer
      submissionStatuses.push({
        problemId,
        status: "WA",
        lastSubmissionTime: latestSubmission.creationTimeSeconds * 1000,
        attempts: chronological.filter((s) => s.verdict !== "TESTING").length,
      });
    }

    return SuccessResponse(submissionStatuses);
  } catch (error) {
    return ErrorResponse((error as Error).message);
  }
};

export default getTrainingSubmissionStatus;



