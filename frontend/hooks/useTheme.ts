"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY, applyTheme, type Theme } from "@/lib/theme";

/** Fired in this tab when the choice changes; other tabs get "storage". */
const CHANGED = "themechange";

function readChoice(): Theme {
  const choice = localStorage.getItem(THEME_KEY);
  return choice === "light" || choice === "system" ? choice : "dark";
}

function onChoice(changed: () => void) {
  window.addEventListener(CHANGED, changed);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener("storage", changed);
  };
}

export function setTheme(theme: Theme) {
  localStorage.setItem(THEME_KEY, theme);
  window.dispatchEvent(new Event(CHANGED));
}

/** The choice, for the control that changes it. */
export const useTheme = () =>
  useSyncExternalStore(onChoice, readChoice, () => "dark" as Theme);

/** Keeps <html> on the choice, and on the device's own theme when it follows that. */
export function syncTheme() {
  const sync = () => {
    applyTheme();
    // the browser's own bar, on phones
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        getComputedStyle(document.documentElement)
          .getPropertyValue("--ground")
          .trim(),
      );
  };
  sync();
  const device = matchMedia("(prefers-color-scheme: light)");
  device.addEventListener("change", sync);
  const stop = onChoice(sync);
  return () => {
    device.removeEventListener("change", sync);
    stop();
  };
}

function onPainted(changed: () => void) {
  const watcher = new MutationObserver(changed);
  watcher.observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  return () => watcher.disconnect();
}

/** Whether the page is light right now, for what CSS cannot reach. */
export const useLightMode = () =>
  useSyncExternalStore(
    onPainted,
    () => document.documentElement.dataset.theme === "light",
    () => false,
  );
