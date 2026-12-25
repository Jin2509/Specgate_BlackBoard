// Tests dragging an idea out of discussion onto a decision column and the mentions shown under a card.
import { cleanup, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";
import type { BoardCard } from "@/types/board";

import { BoardColumn, IDEA_DRAG_TYPE, type BoardDrag } from "./BoardColumn";

const CARD: BoardCard = {
  id: "b1",
  number: 1,
  kind: "idea",
  body: "Use Lean",
  status: "discussing",
  reason: null,
  createdBy: { kind: "human", id: "minh" },
  authorName: "Minh",
  at: "2026-12-18T06:00:00Z",
  atLabel: "13:00",
  source: { channelId: null, messageId: null },
  referencedBy: [3],
};

const REFERENCES = [
  { number: 1, label: "Idea #1: Use Lean", href: "#idea-1" },
  { number: 3, label: "Idea #3: Use Coq", href: "#idea-3" },
];

function createDrag(overrides: Partial<BoardDrag> = {}): BoardDrag {
  return { draggedCardId: null, onDragStart: vi.fn(), onDragEnd: vi.fn(), onDrop: vi.fn(), ...overrides };
}

function renderColumn(status: BoardCard["status"] & string, cards: BoardCard[], drag?: BoardDrag) {
  return render(
    <BoardColumn
      status={status as "discussing" | "decided" | "rejected"}
      cards={cards}
      tasksHref="/tasks"
      references={REFERENCES}
      drag={drag}
      onCreateComment={vi.fn()}
    />,
  );
}

afterEach(cleanup);

describe("BoardColumn", () => {
  it("should let the owner drag an idea in discussion", () => {
    const drag = createDrag();
    renderColumn("discussing", [CARD], drag);
    const card = document.getElementById("idea-1")!;
    expect(card).toHaveAttribute("draggable", "true");
    fireEvent.dragStart(card, { dataTransfer: { setData: vi.fn(), effectAllowed: "" } });
    expect(drag.onDragStart).toHaveBeenCalledWith("b1");
  });

  it("should not let a member drag an idea", () => {
    renderColumn("discussing", [CARD]);
    expect(document.getElementById("idea-1")).toHaveAttribute("draggable", "false");
  });

  it("should ask for the decision of the column the idea is dropped on", () => {
    const drag = createDrag({ draggedCardId: "b1" });
    renderColumn("rejected", [], drag);
    const column = screen.getByRole("region", { name: t.status.rejected });
    expect(screen.getByText(format(t.board.dropHere, { verb: t.status.verbRejected }))).toBeInTheDocument();
    const drop = createEvent.drop(column, { dataTransfer: { getData: () => "b1" } });
    fireEvent(column, drop);
    expect(drag.onDrop).toHaveBeenCalledWith("b1", "rejected");
  });

  it("should link back to the ideas whose comments mention this one", () => {
    renderColumn("discussing", [CARD]);
    expect(screen.getByRole("link", { name: "#3" })).toHaveAttribute("href", "#idea-3");
  });
});
