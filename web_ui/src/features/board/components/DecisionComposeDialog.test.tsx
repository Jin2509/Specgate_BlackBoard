// Tests that the owner writes a decided idea by hand or rewrites it from members' messages.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/i18n";

import { DecisionComposeDialog, toDraftBody } from "./DecisionComposeDialog";
import { createDecision } from "../api/board-actions";

vi.mock("../api/board-actions", () => ({ createDecision: vi.fn(async () => ({ ok: true })) }));

const SOURCES = [
  { messageId: "m1", speaker: "Long", text: "Use Z3 " },
  { messageId: "m2", speaker: "Long", text: "Coq is too heavy" },
  { messageId: "m2", speaker: "Long", text: "for three weeks" },
];

describe("DecisionComposeDialog", () => {
  afterEach(() => {
    cleanup();
    vi.mocked(createDecision).mockClear();
  });

  it("should send a hand-written decision without sources", async () => {
    const onOpenChange = vi.fn();
    render(<DecisionComposeDialog workspaceId="w1" sources={[]} onOpenChange={onOpenChange} />);
    expect(screen.getByText(t.board.writeDecisionTitle)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(t.board.decisionBody), { target: { value: " Ship the demo first " } });
    fireEvent.click(screen.getByRole("button", { name: t.board.writeDecisionSubmit }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(createDecision).toHaveBeenCalledWith({
      workspaceId: "w1",
      body: "Ship the demo first",
      reason: "",
      sourceMessageIds: [],
    });
  });

  it("should prefill the members' words and link each message once", async () => {
    const onOpenChange = vi.fn();
    render(<DecisionComposeDialog workspaceId="w1" sources={SOURCES} onOpenChange={onOpenChange} />);
    expect(screen.getByText(t.board.rewriteDecisionTitle)).toBeInTheDocument();
    expect(screen.getByLabelText(t.board.decisionBody)).toHaveValue("Use Z3\nCoq is too heavy\nfor three weeks");
    fireEvent.change(screen.getByPlaceholderText(t.board.reasonPlaceholder), { target: { value: "Lighter" } });
    fireEvent.click(screen.getByRole("button", { name: t.board.writeDecisionSubmit }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(vi.mocked(createDecision).mock.calls[0][0]).toMatchObject({ reason: "Lighter", sourceMessageIds: ["m1", "m2"] });
  });

  it("should keep the dialog open and show why the decision failed", async () => {
    vi.mocked(createDecision).mockResolvedValueOnce({ ok: false, error: "Only the owner decides." });
    const onOpenChange = vi.fn();
    render(<DecisionComposeDialog workspaceId="w1" sources={SOURCES} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: t.board.writeDecisionSubmit }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Only the owner decides.");
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("should skip empty words when building the draft", () => {
    expect(toDraftBody([{ messageId: "m1", speaker: "Lan", text: "  " }, ...SOURCES.slice(0, 1)])).toBe("Use Z3");
  });
});
