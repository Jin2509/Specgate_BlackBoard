// Tests that the sign-in mascot moves to the next tip on a timer and lets a person pick a tip.
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";

import { MascotGuide, TIP_INTERVAL_MS } from "./MascotGuide";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("MascotGuide", () => {
  it("should show the next tip after the interval", () => {
    const view = within(render(<MascotGuide />).container);
    expect(view.getByText(t.auth.mascotTips[0])).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(TIP_INTERVAL_MS));
    expect(view.getByText(t.auth.mascotTips[1])).toBeInTheDocument();
  });

  it("should keep the tip while the pointer rests on the mascot", () => {
    const { container } = render(<MascotGuide />);
    fireEvent.mouseEnter(container.querySelector("section") as HTMLElement);
    act(() => vi.advanceTimersByTime(TIP_INTERVAL_MS * 2));
    expect(within(container).getByText(t.auth.mascotTips[0])).toBeInTheDocument();
  });

  it("should jump to a tip chosen with its dot", () => {
    const view = within(render(<MascotGuide />).container);
    const total = t.auth.mascotTips.length;
    fireEvent.click(view.getByRole("button", { name: format(t.auth.tipLabel, { number: 3, total }) }));
    expect(view.getByText(t.auth.mascotTips[2])).toBeInTheDocument();
  });
});
