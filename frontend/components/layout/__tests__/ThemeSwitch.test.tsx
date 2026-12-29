import { act, fireEvent, render, screen } from "@testing-library/react";
import ThemeSync from "@/components/providers/ThemeSync";
import ThemeSwitch from "../ThemeSwitch";

let lightDevice = false;
let deviceChanged = () => {};
beforeEach(() => {
  // the test setup's localStorage keeps nothing: give it a memory here
  let kept: string | null = null;
  jest.mocked(localStorage.getItem).mockImplementation(() => kept);
  jest.mocked(localStorage.setItem).mockImplementation((_, value) => {
    kept = value;
  });
  lightDevice = false;
  window.matchMedia = jest.fn().mockImplementation(() => ({
    get matches() {
      return lightDevice;
    },
    addEventListener: (_: string, on: () => void) => (deviceChanged = on),
    removeEventListener: jest.fn(),
  }));
});

const pressed = () =>
  screen
    .getAllByRole("button")
    .filter((b) => b.getAttribute("aria-pressed") === "true")
    .map((b) => b.textContent);
const theme = () => document.documentElement.dataset.theme;

it("starts dark, changes the page at once and remembers the choice", () => {
  render(
    <>
      <ThemeSync />
      <ThemeSwitch />
    </>,
  );
  expect([theme(), pressed()]).toEqual(["dark", ["Dark"]]);
  fireEvent.click(screen.getByRole("button", { name: "Light" }));
  expect([theme(), pressed()]).toEqual(["light", ["Light"]]);
  expect(localStorage.setItem).toHaveBeenCalledWith("theme", "light");
});

it("follows the device while it is told to, and only then", () => {
  render(
    <>
      <ThemeSync />
      <ThemeSwitch />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "System" }));
  expect(theme()).toBe("dark");
  lightDevice = true;
  act(() => deviceChanged());
  expect(theme()).toBe("light");
  fireEvent.click(screen.getByRole("button", { name: "Dark" }));
  act(() => deviceChanged());
  expect(theme()).toBe("dark");
});
