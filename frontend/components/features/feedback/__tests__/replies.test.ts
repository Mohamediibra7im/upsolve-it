import { firstLine, when } from "../replies";

it.each([
  ["\n\n## **Fixed** now\nmore", "Fixed now"],
  ["- `abc300_a` is [solved](/x)", "abc300_a is solved"],
  ["---\n> _Yes_, in Settings", "Yes, in Settings"],
  ["my_long_name * 2", "my_long_name * 2"],
  ["", ""],
])("shows the first line of %j as text", (markdown, text) => {
  expect(firstLine(markdown)).toBe(text);
});

it("says how long ago, then the day", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const at = (ms: number) => when(new Date(now - ms).toISOString(), now);
  expect(at(5_000)).toBe("just now");
  expect(at(5 * 60_000)).toBe("5 min");
  expect(at(3 * 3_600_000)).toBe("3 h");
  expect(at(48 * 3_600_000)).toBe("28 Dec");
  expect(at(400 * 86_400_000)).toMatch(/2025$/);
});
