// Tests that a mascot tip hides once dismissed and remembers that in the cookie the server reads.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { t } from "@/lib/i18n";
import { DISMISSED_TIPS_COOKIE } from "@/utils/dismissed-tips";

import { MascotTipCard } from "./MascotTipCard";

afterEach(() => {
  cleanup();
  document.cookie = `${DISMISSED_TIPS_COOKIE}=; path=/; max-age=0`;
});

describe("MascotTipCard", () => {
  it("should hide the tip and remember it when dismissed", () => {
    render(<MascotTipCard id="channel" text="Channel tip." isDismissible />);
    fireEvent.click(screen.getByRole("button", { name: t.common.tipDismiss }));
    expect(screen.queryByText("Channel tip.")).toBeNull();
    expect(document.cookie).toContain(`${DISMISSED_TIPS_COOKIE}=channel`);
  });

  it("should keep guidance that cannot be dismissed", () => {
    render(<MascotTipCard id={null} text="Enter your key." isDismissible={false} />);
    expect(screen.getByText("Enter your key.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.common.tipDismiss })).toBeNull();
  });
});
