// Tests who sees which task board action, the to do, in progress and done sections, the filter and deadline reminders.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";
import type { TeamMember } from "@/types/workspace";

import { TaskBoardView } from "./TaskBoardView";
import type { TaskView } from "../types/task-view";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../api/task-actions", () => ({
  claimTask: vi.fn(),
  deleteTask: vi.fn(),
  releaseTask: vi.fn(),
  updateTask: vi.fn(),
  updateTaskItemLock: vi.fn(),
  updateTaskLock: vi.fn(),
  updateTaskStatus: vi.fn(),
}));

const MEMBERS = [] as TeamMember[];
const LONG = { id: "long", displayName: "Long", initial: "L", color: 0 };

function createTask(number: number, overrides: Partial<TaskView> = {}): TaskView {
  return {
    id: `tk_${number}`,
    number,
    parentNumber: null,
    body: `task ${number}`,
    status: "todo",
    locked: false,
    dueAt: null,
    isOverdue: false,
    assignee: null,
    createdBy: "Lan",
    assignedBy: null,
    createdAt: "2026-11-27T00:00:00Z",
    doneAt: null,
    dueLabel: "",
    deadlineTone: null,
    ...overrides,
  };
}

function renderBoard(tasks: TaskView[], isOwner: boolean) {
  render(
    <TaskBoardView
      workspaceId="w1"
      board={{ locked: false, tasks }}
      members={MEMBERS}
      viewerId="long"
      isOwner={isOwner}
      joinCode={null}
    />,
  );
}

function rowOf(number: number) {
  return screen.getByText(format(t.tasks.number, { number }), { selector: "li p > span" }).closest("li")!;
}

function sectionOf(title: string) {
  return screen.getByRole("region", { name: new RegExp(`^${title}`) });
}

describe("TaskBoardView", () => {
  afterEach(cleanup);

  it("should let a member claim a waiting task but not add one", () => {
    renderBoard([createTask(1)], false);
    expect(within(rowOf(1)).getByRole("button", { name: t.tasks.claim })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.tasks.add })).not.toBeInTheDocument();
  });

  it("should show a locked task as locked and not claimable", () => {
    renderBoard([createTask(1, { locked: true })], false);
    expect(within(rowOf(1)).getByText(t.tasks.lockedBadge)).toBeInTheDocument();
    expect(within(rowOf(1)).queryByRole("button", { name: t.tasks.claim })).not.toBeInTheDocument();
  });

  it("should show an overdue deadline clearly", () => {
    renderBoard([createTask(1, { dueAt: "2026-11-26T10:00:00Z", dueLabel: "26/11 17:00", deadlineTone: "overdue" })], false);
    expect(within(rowOf(1)).getByText(format(t.tasks.dueOverdue, { time: "26/11 17:00" }))).toBeInTheDocument();
  });

  it("should let the owner add tasks", () => {
    renderBoard([], true);
    expect(screen.getByRole("button", { name: t.tasks.add })).toBeInTheDocument();
  });

  it("should place each big task in the section of its status", () => {
    renderBoard([createTask(1), createTask(2, { status: "doing", assignee: LONG }), createTask(3, { status: "done" })], false);
    expect(within(sectionOf(t.tasks.statusTodo)).getByText("task 1")).toBeInTheDocument();
    expect(within(sectionOf(t.tasks.statusDoing)).getByText("task 2")).toBeInTheDocument();
    expect(within(sectionOf(t.tasks.statusDone)).getByText("task 3")).toBeInTheDocument();
  });

  it("should give the owner edit and delete buttons on each task", () => {
    renderBoard([createTask(1)], true);
    expect(within(rowOf(1)).getByRole("button", { name: format(t.tasks.editTitle, { number: 1 }) })).toBeInTheDocument();
    expect(within(rowOf(1)).getByRole("button", { name: format(t.tasks.deleteTask, { number: 1 }) })).toBeInTheDocument();
  });

  it("should not give a member edit or delete buttons", () => {
    renderBoard([createTask(1)], false);
    expect(within(rowOf(1)).queryByRole("button", { name: format(t.tasks.editTitle, { number: 1 }) })).toBeNull();
  });

  it("should show only the viewer's tasks when filtered", () => {
    renderBoard([createTask(1), createTask(2, { assignee: LONG })], false);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${t.tasks.filterMine}`) }));
    expect(screen.queryByText("task 1")).toBeNull();
    expect(screen.getByText("task 2")).toBeInTheDocument();
  });

  it("should remind the viewer of a deadline coming soon", () => {
    renderBoard(
      [createTask(1, { assignee: LONG, dueAt: "2026-11-28T10:00:00Z", dueLabel: "28/11 17:00", deadlineTone: "soon" })],
      false,
    );
    const reminder = screen.getByRole("region", { name: format(t.tasks.reminderTitle, { count: 1 }) });
    expect(within(reminder).getByText(format(t.tasks.dueSoon, { time: "28/11 17:00" }))).toBeInTheDocument();
  });
});

describe("TaskBoardView idea badge", () => {
  afterEach(cleanup);

  it("should say when the idea of a task is no longer decided", () => {
    renderBoard(
      [
        createTask(1, { status: "done", ideaNumber: 4, ideaStatus: "rejected" }),
        createTask(2, { status: "done", ideaNumber: 5, ideaStatus: "discussing" }),
        createTask(3, { ideaNumber: 6, ideaStatus: "decided" }),
      ],
      true,
    );

    expect(screen.getByText(format(t.tasks.fromRejectedIdea, { number: 4 }))).toBeDefined();
    expect(screen.getByText(format(t.tasks.fromReopenedIdea, { number: 5 }))).toBeDefined();
    expect(screen.getByText(format(t.tasks.fromIdea, { number: 6 }))).toBeDefined();
  });
});
