// Tests the work shown under a decided idea: its tasks, the done count and the owner's create button.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";
import type { BoardCard } from "@/types/board";

import { IdeaWork } from "./IdeaWork";

const DECIDED_CARD: BoardCard = {
  id: "i1",
  number: 1,
  kind: "idea",
  body: "Use Z3",
  status: "decided",
  reason: "Fast enough",
  at: "2026-11-12T06:05:00Z",
  atLabel: "13:05",
  source: { channelId: null, messageId: null },
  createdBy: { kind: "human", id: "lan" },
  authorName: "Lan",
  tasks: [
    { number: 3, body: "Install Z3", status: "done" },
    { number: 4, body: "Write the test suite", status: "doing" },
  ],
  progress: { total: 2, done: 1 },
};

describe("IdeaWork", () => {
  afterEach(cleanup);

  it("should show the tasks of the idea and how many are done", () => {
    render(<IdeaWork card={DECIDED_CARD} tasksHref="/w/w1/tasks" />);
    expect(screen.getByText(format(t.board.workProgress, { done: 1, total: 2 }))).toBeInTheDocument();
    expect(screen.getByText("Write the test suite")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.board.openTasks })).toHaveAttribute("href", "/w/w1/tasks");
  });

  it("should offer the create button only when the viewer owns the workspace", () => {
    const onCreateTask = vi.fn();
    const { rerender } = render(<IdeaWork card={DECIDED_CARD} tasksHref="/w/w1/tasks" />);
    expect(screen.queryByRole("button", { name: t.board.createTask })).not.toBeInTheDocument();

    rerender(<IdeaWork card={DECIDED_CARD} tasksHref="/w/w1/tasks" onCreateTask={onCreateTask} />);
    fireEvent.click(screen.getByRole("button", { name: t.board.createTask }));
    expect(onCreateTask).toHaveBeenCalledOnce();
  });

  it("should say no task exists yet for a newly decided idea", () => {
    render(<IdeaWork card={{ ...DECIDED_CARD, tasks: [], progress: { total: 0, done: 0 } }} tasksHref="/w/w1/tasks" />);
    expect(screen.getByText(t.board.workNone)).toBeInTheDocument();
  });
});
