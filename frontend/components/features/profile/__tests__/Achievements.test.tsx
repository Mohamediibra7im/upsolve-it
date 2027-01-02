import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import {
  Achievements,
  isEarned,
  trainingAchievements,
} from "../Achievements";

describe("trainingAchievements", () => {
  it("returns all 9 training achievements with expected targets", () => {
    const items = trainingAchievements({
      sessions: 10,
      solveRate: 60,
      upsolved: 5,
      avgPerformance: 1300,
    });

    expect(items).toHaveLength(9);
    expect(items.map((a) => [a.name, a.target])).toEqual([
      ["Gladiator", 5],
      ["Dedicated", 25],
      ["Centurion", 100],
      ["Marksman", 70],
      ["Upsolve Elite", 1],
      ["Queue Cleaner", 10],
      ["Upsolve Master", 50],
      ["Performance Titan", 1200],
      ["Performance Legend", 1600],
    ]);
  });

  it("marks new achievements as earned once targets are met", () => {
    const items = trainingAchievements({
      sessions: 100,
      solveRate: 75,
      upsolved: 50,
      avgPerformance: 1600,
    });

    expect(items.every(isEarned)).toBe(true);
  });

  it("renders progress bars for unearned entries and Earned badges for met targets", () => {
    const items = trainingAchievements({
      sessions: 25,
      solveRate: 50,
      upsolved: 10,
      avgPerformance: 1500,
    });

    render(<Achievements items={items} />);

    // Earned: Gladiator (5), Dedicated (25), Upsolve Elite (1), Queue Cleaner (10), Performance Titan (1200)
    expect(screen.getAllByText("Earned")).toHaveLength(5);
    // Unearned progress bars for the remaining 4 milestones
    expect(screen.getByText("25 of 100")).toBeInTheDocument();
    expect(screen.getByText("10 of 50")).toBeInTheDocument();
    expect(screen.getByText("1500 of 1600")).toBeInTheDocument();
    expect(screen.getByText("50% of 70%")).toBeInTheDocument();
  });
});
