import { notFoundYet } from "../notFound";

const both = { codeforces: true, atcoder: true };

describe("notFoundYet", () => {
  it("names a judge that could not be reached", () => {
    const text = notFoundYet({ connected: both, unreached: ["atcoder"] });
    expect(text).toMatch(/AtCoder could not be reached/);
    expect(text).toMatch(/try again/i);
  });

  it("says when the AtCoder handle is not connected, so waiting is no use", () => {
    const text = notFoundYet({
      connected: { codeforces: true, atcoder: false },
      unreached: [],
    });
    expect(text).toMatch(/AtCoder handle is not connected/);
    expect(text).toMatch(/Settings/);
  });

  it("says the same for a missing Codeforces handle", () => {
    expect(
      notFoundYet({
        connected: { codeforces: false, atcoder: true },
        unreached: [],
      }),
    ).toMatch(/Codeforces handle is not connected/);
  });

  it("otherwise explains the wait for AtCoder and that the day is safe", () => {
    const text = notFoundYet({ connected: both, unreached: [] });
    expect(text).toMatch(/AtCoder accept can take several hours/);
    expect(text).toMatch(/keeps checking/);
    expect(text).toMatch(/counts for the day it was accepted/);
  });
});
