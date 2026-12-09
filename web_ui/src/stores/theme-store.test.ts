// Tests applying, remembering and reading back the colour theme.
import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_THEME, THEME_STORAGE_KEY, getTheme, subscribeTheme, updateTheme } from "./theme-store";

afterEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
});

describe("theme store", () => {
  it("should fall back to the default theme when none is applied", () => {
    expect(getTheme()).toBe(DEFAULT_THEME);
  });

  it("should apply and remember the chosen theme", () => {
    updateTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(getTheme()).toBe("light");
  });

  it("should tell subscribers when the theme changes", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeTheme(listener);
    updateTheme("light");
    unsubscribe();
    updateTheme("dark");
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
