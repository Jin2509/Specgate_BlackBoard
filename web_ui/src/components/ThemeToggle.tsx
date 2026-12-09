"use client";
// Switches the whole app between the dark and the light colour theme.
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";

import { IconButton } from "@/components/IconButton";
import { t } from "@/lib/i18n";
import { getServerTheme, getTheme, subscribeTheme, updateTheme } from "@/stores/theme-store";

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, getServerTheme);
  const isDark = theme === "dark";
  return (
    <IconButton
      label={isDark ? t.common.themeToLight : t.common.themeToDark}
      onClick={() => updateTheme(isDark ? "light" : "dark")}
      className={className}
    >
      {isDark ? <Sun /> : <Moon />}
    </IconButton>
  );
}
