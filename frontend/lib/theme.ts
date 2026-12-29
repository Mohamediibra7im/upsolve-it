/** What someone can choose; without a choice the site is dark. */
export type Theme = "dark" | "light" | "system";

export const THEME_KEY = "theme";

/**
 * Puts the chosen theme on <html>, where globals.css reads it. It also runs as
 * text in <head>, before the first paint, so it may use nothing from outside
 * itself: that is why the key is spelled out here.
 */
export function applyTheme() {
  let choice: string | null = null;
  try {
    choice = localStorage.getItem("theme");
  } catch {
    // storage is blocked: stay dark
  }
  const light =
    choice === "light" ||
    (choice === "system" &&
      matchMedia("(prefers-color-scheme: light)").matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
}

export const THEME_SCRIPT = `(${applyTheme.toString()})()`;
