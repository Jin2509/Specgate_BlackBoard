// Verifies that a selected passage can be rewritten before saving and is announced as edited.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";

import { HighlightDialog } from "./HighlightDialog";
import { createHighlight } from "../api/channel-actions";

vi.mock("../api/channel-actions", () => ({ createHighlight: vi.fn() }));

const SELECTION = "data, seed";
const SPEAKER = "Long";

function renderDialog() {
  vi.mocked(createHighlight).mockResolvedValue({ ok: true, skippedCount: 0 });
  const segment = {
    messageId: "m1",
    channelId: "c1",
    part: null,
    text: SELECTION,
    speaker: SPEAKER,
    source: "The runner needs data, seed.",
    own: false,
  };
  render(
    <HighlightDialog draft={{ workspaceId: "w1", channelId: "c1", segments: [segment] }} onClose={vi.fn()} onSaved={vi.fn()} />,
  );
  return screen.getByRole("textbox", { name: format(t.channel.segmentOf, { speaker: SPEAKER }) });
}

afterEach(cleanup);

describe("HighlightDialog", () => {
  it("should save added words together with the original selection", () => {
    const passage = renderDialog();

    fireEvent.change(passage, { target: { value: `${SELECTION} and a GPU` } });

    expect(document.body.textContent).toContain(t.channel.agentReadsEdited);
    fireEvent.click(screen.getByRole("button", { name: t.channel.saveHighlight }));
    expect(createHighlight).toHaveBeenCalledWith(
      expect.objectContaining({ segments: [expect.objectContaining({ text: `${SELECTION} and a GPU`, original: SELECTION })] }),
    );
  });

  it("should not call a trimmed passage edited", () => {
    const passage = renderDialog();

    fireEvent.change(passage, { target: { value: "data" } });

    expect(document.body.textContent).not.toContain(t.channel.agentReadsEdited);
  });

  it("should block saving an empty passage", () => {
    const passage = renderDialog();

    fireEvent.change(passage, { target: { value: "  " } });

    expect(screen.getByRole("button", { name: t.channel.saveHighlight })).toHaveProperty("disabled", true);
  });
});
