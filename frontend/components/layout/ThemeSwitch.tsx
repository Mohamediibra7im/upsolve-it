"use client";

import { Monitor, Moon, Sun, SunMoon } from "lucide-react";
import { RadioGroup, RadioItem } from "@radix-ui/react-dropdown-menu";
import { useUser } from "@/hooks/auth";
import { setTheme, useTheme } from "@/hooks/useTheme";
import type { Theme } from "@/lib/theme";

const options = [
  { theme: "dark", label: "Dark", Icon: Moon },
  { theme: "light", label: "Light", Icon: Sun },
  { theme: "system", label: "System", Icon: Monitor },
] as const;

/** Dark, light or whatever the device uses. */
export default function ThemeSwitch() {
  const chosen = useTheme();
  return (
    <div className="u-seg" role="group" aria-label="Theme">
      {options.map(({ theme, label, Icon }) => (
        <button
          key={theme}
          type="button"
          className="inline-flex items-center gap-1.5"
          aria-pressed={chosen === theme}
          onClick={() => setTheme(theme)}
        >
          <Icon className="size-3.5" aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
}

/** The same choice as one row of a menu, which stays open to show the result. */
export function ThemeMenuRow() {
  return (
    <div className="u-menu__item u-acct-item !cursor-default !py-1 !pr-1">
      <SunMoon aria-hidden="true" />
      <span className="flex-1">Theme</span>
      <RadioGroup
        className="u-seg"
        aria-label="Theme"
        value={useTheme()}
        onValueChange={(theme) => setTheme(theme as Theme)}
      >
        {options.map(({ theme, label, Icon }) => (
          <RadioItem
            key={theme}
            value={theme}
            asChild
            onSelect={(event) => event.preventDefault()}
          >
            <button type="button" aria-label={label} title={label}>
              <Icon className="size-4" aria-hidden="true" />
            </button>
          </RadioItem>
        ))}
      </RadioGroup>
    </div>
  );
}

/** In the footer, for visitors: members have the choice in their own menu. */
export function VisitorThemeSwitch() {
  const { user } = useUser();
  return user ? null : <ThemeSwitch />;
}
