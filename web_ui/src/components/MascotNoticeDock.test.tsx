// Tests that the corner mascot shows missed errors and lets the person read and clear them.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { format, t } from "@/lib/i18n";
import { createMascotNotice, deleteMascotNotices, listMascotNotices } from "@/stores/mascot-notice-store";

import { MascotNoticeDock } from "./MascotNoticeDock";

afterEach(() => {
  cleanup();
  deleteMascotNotices();
});

describe("MascotNoticeDock", () => {
  it("should stay hidden while there is nothing to show", () => {
    const { container } = render(<MascotNoticeDock />);
    expect(container).toBeEmptyDOMElement();
  });

  it("should show the newest missed error next to the mascot", () => {
    render(<MascotNoticeDock />);
    act(() => {
      createMascotNotice("Could not save.");
      createMascotNotice("Could not send.");
    });
    expect(screen.getByText("Could not send.")).toBeInTheDocument();
    expect(screen.queryByText("Could not save.")).not.toBeInTheDocument();
  });

  it("should list every missed error when the mascot is opened", () => {
    render(<MascotNoticeDock />);
    act(() => {
      createMascotNotice("Could not save.");
      createMascotNotice("Could not send.");
    });
    fireEvent.click(screen.getByRole("button", { name: format(t.common.mascotNoticesOpen, { count: 2 }) }));
    expect(screen.getByText("Could not save.")).toBeInTheDocument();
    expect(screen.getByText("Could not send.")).toBeInTheDocument();
  });

  it("should clear every missed error when the person confirms", () => {
    render(<MascotNoticeDock />);
    act(() => createMascotNotice("Could not save."));
    fireEvent.click(screen.getByRole("button", { name: format(t.common.mascotNoticesOpen, { count: 1 }) }));
    fireEvent.click(screen.getByRole("button", { name: t.common.mascotNoticesClear }));
    expect(listMascotNotices()).toEqual([]);
  });
});
