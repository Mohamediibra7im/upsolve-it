import { fireEvent, render, screen } from "@testing-library/react";
import DailyStreak from "../DailyStreak";
import type { Daily } from "@/hooks/data/useDaily";

const daily: Daily = {
  today: "2026-11-30",
  day: "2026-11-30",
  problems: [
    {
      judge: "codeforces",
      contestId: 1996,
      index: "E",
      name: "Decode",
      rating: 1600,
      tags: ["dp"],
      url: "https://codeforces.com/problemset/problem/1996/E",
    },
    {
      judge: "atcoder",
      contestId: "abc300",
      index: "E",
      name: "Dice Product 3",
      rating: 2900,
      tags: [],
      url: "https://atcoder.jp/contests/abc300/tasks/abc300_e",
    },
  ],
  solvedJudge: null,
  firstDay: "2026-11-28",
  solvedDays: ["2026-11-28", "2026-11-29"],
  done: false,
  current: 2,
  best: 6,
  resetsAt: Date.parse("2026-12-01T00:00:00Z"),
};
let answer: Daily | undefined = daily;
jest.mock("@/hooks/data/useDaily", () => ({
  __esModule: true,
  default: () => ({ daily: answer, isLoading: !answer }),
  useDailyAutoCheck: jest.fn(),
}));
jest.mock("@/components/providers/Toast", () => ({
  useToast: () => ({ toast: jest.fn() }),
}));

const open = () =>
  fireEvent.pointerDown(screen.getByRole("button", { name: /daily streak/i }), {
    button: 0,
    ctrlKey: false,
    pointerType: "mouse",
  });

describe("DailyStreak", () => {
  beforeEach(() => {
    answer = daily;
    jest.useFakeTimers().setSystemTime(Date.parse("2026-11-30T18:48:00Z"));
  });
  afterEach(() => jest.useRealTimers());

  // getBy* throws when the element is missing: finding it is the assertion

  it("shows the streak beside the flame, and says whether today is done", () => {
    const first = render(<DailyStreak />);
    const trigger = screen.getByRole("button", {
      name: /2 days.*today not done/i,
    });
    expect(trigger.textContent).toBe("2");
    first.unmount();

    answer = { ...daily, done: true, current: 3 };
    render(<DailyStreak />);
    expect(
      screen.getByRole("button", { name: /3 days.*done today/i }).textContent,
    ).toBe("3");
  });

  it("shows nothing it does not know while the streak loads", () => {
    answer = undefined;
    render(<DailyStreak />);
    expect(
      screen.getByRole("button", { name: /daily streak/i }).textContent,
    ).toBe("");
  });

  it("opens on today's two problems, the month and the time left", () => {
    render(<DailyStreak />);
    open();
    screen.getByText("Decode");
    screen.getByText("Dice Product 3");
    screen.getByText("1600");
    screen.getByText(/November 2026/);
    screen.getByText("05:12:00");
    screen.getByLabelText(/time left today: 5h 12m/i);
    screen.getByLabelText(/28 November, solved/i);
    screen.getByLabelText(/30 November, today/i);
    expect(
      screen.getByRole("link", { name: /solve today/i }).getAttribute("href"),
    ).toBe("/daily");
    // an earlier day opens that day's problems
    expect(
      screen.getByLabelText(/28 November, solved/i).getAttribute("href"),
    ).toBe("/daily?day=2026-11-28");
  });

  it("links only the days that had problems, and goes back no further", () => {
    render(<DailyStreak />);
    open();
    // the 27th is before the first day with problems: shown, not a link
    expect(screen.getByLabelText(/27 November/i).tagName).toBe("SPAN");
    expect(screen.getByLabelText(/28 November/i).tagName).toBe("A");
    expect(
      (
        screen.getByRole("button", {
          name: /earlier month/i,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("marks the solved problem and an AtCoder rating as an estimate", () => {
    answer = { ...daily, done: true, solvedJudge: "codeforces" };
    render(<DailyStreak />);
    open();
    expect(screen.getByText("Decode").closest("li")?.dataset.solved).toBe(
      "true",
    );
    expect(
      screen.getByText("Dice Product 3").closest("li")?.dataset.solved,
    ).toBeUndefined();
    expect(screen.getByText("2900").textContent).toMatch(/estimated/);
    expect(screen.getByText("1600").textContent).toBe("1600");
  });

  it("says so when the day has no problems yet", () => {
    answer = { ...daily, problems: [] };
    render(<DailyStreak />);
    open();
    screen.getByText(/could not be reached/i);
  });
});
