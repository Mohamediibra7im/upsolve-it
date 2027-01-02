import { renderHook } from "@testing-library/react";
import { isEarned } from "../Achievements";
import { useProfileData } from "../useProfileData";

const getStreaks = jest.fn();
jest.mock("swr", () => ({
  __esModule: true,
  default: () => ({ data: getStreaks() }),
}));
jest.mock("@/lib/apiClient", () => ({ swrFetcher: jest.fn() }));
jest.mock("@/hooks/auth", () => ({ useUser: () => ({ user: {} }) }));
jest.mock("@/hooks/data", () => ({
  useHistory: () => ({ history: [] }),
  useUpsolvedProblems: () => ({ upsolvedProblems: [] }),
}));

describe("Week streak", () => {
  it.each([
    { bestTrainingStreak: 0, earned: false },
    { bestTrainingStreak: 6, earned: false },
    { bestTrainingStreak: 7, earned: true },
  ])("counts $bestTrainingStreak training days even with a longer upsolve streak", ({
    bestTrainingStreak,
    earned,
  }) => {
    getStreaks.mockReturnValue({
      trainingStreak: 0,
      bestTrainingStreak,
      upsolveStreak: 14,
      bestStreak: 14,
      consistencyScore: 0,
    });
    const { result } = renderHook(useProfileData);
    const week = result.current.achievements.find((a) => a.name === "Week streak");
    expect(week).toMatchObject({ value: bestTrainingStreak, target: 7 });
    expect(isEarned(week!)).toBe(earned);
  });
});
