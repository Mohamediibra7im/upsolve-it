import {
  problemPayload,
  sessionPayload,
} from "@/services/training/sessionPayload";
import type { Training } from "@/types/Training";
import type { TrainingProblem } from "@/types/TrainingProblem";

const problem: TrainingProblem = {
  contestId: 1,
  problemsetName: "",
  index: "A",
  name: "Watermelon",
  type: "PROGRAMMING",
  points: 0,
  rating: 800,
  tags: ["math"],
  url: "https://codeforces.com/contest/1/problem/A",
  solvedTime: null,
};
const session: Training = {
  startTime: 1000,
  endTime: 5000,
  customRatings: { P1: 800, P2: 900, P3: 1000, P4: 1100 },
  problems: [problem],
  performance: 1234,
  breakUsedMs: 60,
};

it("fills in the id and the expected time a problem does not have", () => {
  expect(problemPayload(problem)).toMatchObject({
    problemId: "1_A",
    expectedTimeSeconds: 600,
  });
});

it("keeps the id and the expected time a problem already has", () => {
  expect(
    problemPayload({ ...problem, problemId: "abc300_a", expectedTimeSeconds: 90 }),
  ).toMatchObject({ problemId: "abc300_a", expectedTimeSeconds: 90 });
});

it("sends a problem without a rating as 0", () => {
  const unrated = { ...problem, rating: undefined } as unknown as TrainingProblem;
  expect(problemPayload(unrated)).toMatchObject({
    rating: 0,
    expectedTimeSeconds: 600,
  });
});

it("carries over what happened to the problem in the session", () => {
  const solved = {
    startedAt: 1100,
    solvedAt: 1600,
    solvedTime: 1600,
    timeSpentSeconds: 500,
    speedStatus: "normal" as const,
    attempts: 2,
    isSolved: true,
  };
  expect(problemPayload({ ...problem, ...solved })).toMatchObject(solved);
});

it("sends the session with its problems, tags and defaults", () => {
  expect(sessionPayload(session, ["dp"])).toMatchObject({
    startTime: 1000,
    endTime: 5000,
    customRatings: session.customRatings,
    level: "",
    weaknessFallback: false,
    tags: ["dp"],
    problems: [problemPayload(problem)],
  });
  expect(sessionPayload(session).tags).toEqual([]);
});

it("sends the training mode of the session", () => {
  const speed: Training = { ...session, trainingMode: "speed" };
  expect(sessionPayload(speed).trainingMode).toBe("speed");
});

it("leaves out what the server works out itself", () => {
  const body = sessionPayload(session);
  expect(body).not.toHaveProperty("performance");
  expect(body).not.toHaveProperty("breakUsedMs");
});
