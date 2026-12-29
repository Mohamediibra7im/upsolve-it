import {
  isValidCodeforcesHandleFormat,
  normalizeCodeforcesHandleInput,
} from "../handle";

describe("normalizeCodeforcesHandleInput", () => {
  it("drops the spaces around a handle and leaves its case alone", () => {
    expect(normalizeCodeforcesHandleInput("  Tourist \n")).toBe("Tourist");
    expect(normalizeCodeforcesHandleInput("   ")).toBe("");
  });

  it("drops one @ in front, and the space after it", () => {
    expect(normalizeCodeforcesHandleInput("@tourist")).toBe("tourist");
    expect(normalizeCodeforcesHandleInput(" @ tourist")).toBe("tourist");
    expect(normalizeCodeforcesHandleInput("@@tourist")).toBe("@tourist");
  });

  it.each([
    "https://codeforces.com/profile/tourist",
    "http://www.codeforces.com/profile/tourist/",
    "codeforces.com/profile/tourist?locale=en",
    "https://CodeForces.com/Profile/tourist#ratings",
    "see https://codeforces.com/profile/tourist for him",
  ])("takes the handle out of a profile link: %s", (link) => {
    expect(normalizeCodeforcesHandleInput(link)).toBe("tourist");
  });

  it("undoes percent-encoding in a link, and keeps what cannot be undone", () => {
    expect(
      normalizeCodeforcesHandleInput("codeforces.com/profile/red%2Ecoder"),
    ).toBe("red.coder");
    expect(normalizeCodeforcesHandleInput("codeforces.com/profile/a%ZZ")).toBe(
      "a%ZZ",
    );
  });

  it("leaves any other link as it was typed, for the format check to refuse", () => {
    const link = "https://codeforces.com/contest/1996";
    expect(normalizeCodeforcesHandleInput(link)).toBe(link);
    expect(isValidCodeforcesHandleFormat(link)).toBe(false);
  });
});

describe("isValidCodeforcesHandleFormat", () => {
  it("takes 3 to 24 characters and no other length", () => {
    expect(isValidCodeforcesHandleFormat("ab")).toBe(false);
    expect(isValidCodeforcesHandleFormat("abc")).toBe(true);
    expect(isValidCodeforcesHandleFormat("a".repeat(24))).toBe(true);
    expect(isValidCodeforcesHandleFormat("a".repeat(25))).toBe(false);
    expect(isValidCodeforcesHandleFormat("")).toBe(false);
  });

  it("takes letters, digits, points and underscores only", () => {
    expect(isValidCodeforcesHandleFormat("Red_Coder.99")).toBe(true);
    for (const bad of ["red coder", "red-coder", "@red", "réd", "red\n"])
      expect(isValidCodeforcesHandleFormat(bad)).toBe(false);
  });
});
