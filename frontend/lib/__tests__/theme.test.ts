import { readFileSync } from "fs";
import { join } from "path";
import { THEME_SCRIPT, applyTheme } from "../theme";

const page = document.documentElement;
const choose = (theme: string | null) =>
  jest.mocked(localStorage.getItem).mockReturnValue(theme);
const device = (light: boolean) => {
  window.matchMedia = jest.fn().mockReturnValue({ matches: light });
};

it.each([
  [null, true, "dark"],
  ["dark", true, "dark"],
  ["light", false, "light"],
  ["system", true, "light"],
  ["system", false, "dark"],
])(
  "choice %s on a device that is light: %s gives %s",
  (choice, light, want) => {
    choose(choice);
    device(light);
    applyTheme();
    expect(page.dataset.theme).toBe(want);
  },
);

it("works as text in <head>, where nothing else is loaded", () => {
  choose("light");
  delete page.dataset.theme;
  new Function(THEME_SCRIPT)();
  expect(page.dataset.theme).toBe("light");
});

// ---- the colours themselves, read from globals.css

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");
const tokens = (selector: string) => {
  const from = css.indexOf(`${selector} {`);
  return Object.fromEntries(
    [
      ...css
        .slice(from, css.indexOf("\n  }", from))
        .matchAll(/--([\w-]+): (#[0-9a-f]{6});/g),
    ].map((m) => [m[1], m[2]]),
  );
};
const luminance = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

describe.each([
  ["dark", ":root"],
  ["light", ':root[data-theme="light"]'],
])("the %s colours", (_, selector) => {
  const colour = tokens(selector);
  const grounds = ["ground", "surface", "surface-sunk"];
  const words = [
    "ink",
    "ink-muted",
    "ink-faint",
    "accent-ink",
    "solved",
    "failed",
    "pending",
    ...Object.keys(colour).filter((name) => name.startsWith("rank-")),
  ];
  const pairs = [
    ...words.flatMap((word) => grounds.map((ground) => [word, ground])),
    ["solved", "solved-soft"],
    ["failed", "failed-soft"],
    ["pending", "pending-soft"],
    ["ground", "solved"],
    ["ground", "failed"],
    ["on-accent", "accent"],
    ["accent-ink", "accent-soft"],
    ["on-inverse", "inverse"],
    ["inverse-muted", "inverse"],
  ];

  it("can be read: 4.5 to 1 for every text colour on what it sits on", () => {
    expect(words.length).toBe(14);
    expect(
      pairs.filter(([a, b]) => contrast(colour[a], colour[b]) < 4.5),
    ).toEqual([]);
  });
});

it("gives light a value for every colour dark has", () => {
  const light = tokens(':root[data-theme="light"]');
  // shapes of the flame that are bright in both
  const shared = ["flame-core"];
  expect(
    Object.keys(tokens(":root")).filter(
      (name) => !(name in light) && !shared.includes(name),
    ),
  ).toEqual([]);
});
