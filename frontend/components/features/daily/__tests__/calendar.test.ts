import {
  clock,
  flameTier,
  monthGrid,
  shiftMonth,
  timeLeft,
  untilRefresh,
} from "../calendar";

const states = (month: string, solved: string[], today: string) =>
  Object.fromEntries(
    monthGrid(month, solved, today)
      .filter((c) => c !== null)
      .map((c) => [c.date, c.state]),
  );

describe("monthGrid", () => {
  it("lays a month out in weeks that start on Sunday", () => {
    // 1 November 2026 is a Sunday, 1 December a Tuesday
    const november = monthGrid("2026-11", [], "2026-11-30");
    expect(november[0]).toMatchObject({ day: "2026-11-01", date: 1 });
    expect(november.filter(Boolean)).toHaveLength(30);

    const december = monthGrid("2026-12", [], "2026-11-30");
    expect(december.slice(0, 2)).toEqual([null, null]);
    expect(december[2]).toMatchObject({ day: "2026-12-01", date: 1 });
    expect(december.filter(Boolean)).toHaveLength(31);
  });

  it("marks solved days, today, missed days and days to come", () => {
    const s = states("2026-11", ["2026-11-26", "2026-11-28"], "2026-11-29");
    expect(s[26]).toBe("solved");
    expect(s[27]).toBe("missed");
    expect(s[28]).toBe("solved");
    expect(s[29]).toBe("today");
    expect(s[30]).toBe("future");
  });

  it("shows today as solved once it is", () => {
    expect(states("2026-11", ["2026-11-29"], "2026-11-29")[29]).toBe("solved");
  });

  it("does not call a day missed before the member's first solved day", () => {
    const s = states("2026-11", ["2026-11-26"], "2026-11-29");
    expect(s[25]).toBe("before");
    expect(s[1]).toBe("before");
    // nobody who has never solved one has missed anything
    expect(states("2026-11", [], "2026-11-29")[10]).toBe("before");
  });

  it("reads a whole month that is past or to come", () => {
    const past = states("2026-10", ["2026-09-30"], "2026-11-29");
    expect(new Set(Object.values(past))).toEqual(new Set(["missed"]));
    const next = states("2026-12", ["2026-11-29"], "2026-11-29");
    expect(new Set(Object.values(next))).toEqual(new Set(["future"]));
  });
});

describe("shiftMonth", () => {
  it("moves across the end of a year", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-11", 0)).toBe("2026-11");
  });
});

describe("untilRefresh", () => {
  it("waits until just after the day ends", () => {
    expect(untilRefresh(10_000, 4_000)).toBe(7_000);
  });
  it("does not ask again at once when the day it was given is already over", () => {
    expect(untilRefresh(10_000, 10_000)).toBe(60_000);
    expect(untilRefresh(10_000, 99_000)).toBe(60_000);
  });
});

describe("clock", () => {
  it("shows what is left as hours, minutes and seconds", () => {
    expect(clock(5 * 3_600_000 + 12 * 60_000 + 7_000)).toBe("05:12:07");
    expect(clock(23 * 3_600_000 + 59 * 60_000 + 59_999)).toBe("23:59:59");
    expect(clock(999)).toBe("00:00:00");
    expect(clock(-5)).toBe("00:00:00");
  });
});

describe("timeLeft", () => {
  it("says how long until the next day in hours and minutes", () => {
    expect(timeLeft(5 * 3_600_000 + 12 * 60_000)).toBe("5h 12m");
    expect(timeLeft(59 * 60_000 + 59_000)).toBe("59m");
    expect(timeLeft(20_000)).toBe("under a minute");
    expect(timeLeft(-5)).toBe("under a minute");
  });
});

describe("flameTier", () => {
  it("changes the flame on the day the streak reaches it, not before", () => {
    const tiers = [0, 1, 6, 7, 29, 30, 99, 100, 364, 365, 900];
    expect(tiers.map((d) => flameTier(d).tier)).toEqual([
      1, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5,
    ]);
    expect(flameTier(82).next).toEqual({ name: "White heat", from: 100 });
    expect(flameTier(365).next).toBeNull();
  });
});
