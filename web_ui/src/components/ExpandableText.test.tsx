// Tests that long messages are cut to one line and can be opened and closed.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { t } from "@/lib/i18n";

import { COLLAPSED_LENGTH_MAX, ExpandableText } from "./ExpandableText";

const LONG_TEXT = "word ".repeat(40).trim();

afterEach(cleanup);

describe("ExpandableText", () => {
  it("should show a short message in full without a button", () => {
    render(<ExpandableText text="Hello" />);
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("should cut a long message until the reader asks for the rest", () => {
    const { container } = render(<ExpandableText text={LONG_TEXT} />);
    expect(container.textContent).not.toContain(LONG_TEXT);
    expect(container.textContent!.length).toBeLessThan(COLLAPSED_LENGTH_MAX + t.common.showMore.length + 2);
    fireEvent.click(screen.getByRole("button", { name: t.common.showMore }));
    expect(container.textContent).toContain(LONG_TEXT);
    expect(screen.getByRole("button", { name: t.common.showLess })).toHaveAttribute("aria-expanded", "true");
  });
});
