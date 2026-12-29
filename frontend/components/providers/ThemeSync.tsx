"use client";

import { useEffect } from "react";
import { syncTheme } from "@/hooks/useTheme";

/** Follows the theme after the first paint, which THEME_SCRIPT takes care of. */
export default function ThemeSync() {
  useEffect(syncTheme, []);
  return null;
}
