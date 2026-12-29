import robots from "../robots";

/** A robots.txt rule: "*" stands for anything, and the rest is a prefix. */
const blocked = (address: string) =>
  [(robots().rules as { disallow: string[] }).disallow].flat().some((rule) =>
    new RegExp(
      `^${rule
        .split("*")
        .map((part) => part.replace(/[.?+^$()[\]{}|\\]/g, "\\$&"))
        .join(".*")}`,
    ).test(address),
  );

it("keeps crawlers out of the endless filter combinations, not out of the pages", () => {
  expect(blocked("/problems?tag=dp&page=40")).toBe(true);
  expect(blocked("/problems/codeforces/4/A?tag=dp&min=800")).toBe(true);
  expect(blocked("/api/problems/catalog")).toBe(true);
  expect(blocked("/problems")).toBe(false);
  expect(blocked("/problems/codeforces/4/A")).toBe(false);
  expect(blocked("/topics")).toBe(false);
});
