// Tests that an error toast stays ten seconds and then hands its message to the corner mascot.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";
import { deleteMascotNotices, listMascotNotices } from "@/stores/mascot-notice-store";
import { dismissToast, listToasts, showErrorToast, showSuccessToast } from "@/stores/toast-store";

import { DURATION_MS_BY_TONE, Toaster } from "./Toaster";

const ERROR_TEXT = "Could not save the card. Try again.";
const EXIT_ANIMATION_MS = 500;

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  for (const toast of listToasts()) dismissToast(toast.id);
  deleteMascotNotices();
  vi.useRealTimers();
});

function waitFor(durationMs: number): void {
  act(() => vi.advanceTimersByTime(durationMs));
}

describe("Toaster", () => {
  it("should keep an error toast on screen for ten seconds", () => {
    render(<Toaster />);
    act(() => showErrorToast(ERROR_TEXT));
    waitFor(DURATION_MS_BY_TONE.error - 1);
    expect(listToasts().map((toast) => toast.text)).toEqual([ERROR_TEXT]);
    expect(listMascotNotices()).toEqual([]);
  });

  it("should show the error with the mascot after the toast times out", () => {
    render(<Toaster />);
    act(() => showErrorToast(ERROR_TEXT));
    waitFor(DURATION_MS_BY_TONE.error + EXIT_ANIMATION_MS);
    expect(listToasts()).toEqual([]);
    expect(screen.getByRole("button", { name: format(t.common.mascotNoticesOpen, { count: 1 }) })).toBeInTheDocument();
    expect(screen.getByText(ERROR_TEXT)).toBeInTheDocument();
  });

  it("should not hand a closed error to the mascot", () => {
    render(<Toaster />);
    act(() => showErrorToast(ERROR_TEXT));
    fireEvent.click(screen.getByRole("button", { name: t.common.close }));
    waitFor(DURATION_MS_BY_TONE.error + EXIT_ANIMATION_MS);
    expect(listMascotNotices()).toEqual([]);
  });

  it("should not hand a success message to the mascot", () => {
    render(<Toaster />);
    act(() => showSuccessToast("Saved."));
    waitFor(DURATION_MS_BY_TONE.success + EXIT_ANIMATION_MS);
    expect(listMascotNotices()).toEqual([]);
  });
});
