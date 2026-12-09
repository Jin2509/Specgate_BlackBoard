// Tests sorting big tasks into the to do, in progress and done sections and filtering the tree.
import { describe, expect, it } from "vitest";

import type { Task } from "@/types/task";

import { filterTaskTree, toSectionStatus, toTaskSections } from "./task-sections";
import { toTaskTree } from "./task-tree";

function createTask(number: number, overrides: Partial<Task> = {}): Task {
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
    createdBy: "owner",
    assignedBy: null,
    createdAt: "2026-12-01T00:00:00Z",
    doneAt: null,
    ...overrides,
  };
}

const LAN = { id: "lan", displayName: "Lan", initial: "L", color: 0 };

describe("toSectionStatus", () => {
  it("should put a big task in progress when one of its subtasks has started", () => {
    const [root] = toTaskTree([createTask(1), createTask(2, { parentNumber: 1, status: "doing" })]);
    expect(toSectionStatus(root)).toBe("doing");
  });

  it("should keep a big task to do while nothing under it has started", () => {
    const [root] = toTaskTree([createTask(1), createTask(2, { parentNumber: 1 })]);
    expect(toSectionStatus(root)).toBe("todo");
  });

  it("should put a big task marked done in the done section", () => {
    const [root] = toTaskTree([createTask(1, { status: "done" }), createTask(2, { parentNumber: 1 })]);
    expect(toSectionStatus(root)).toBe("done");
  });
});

describe("toTaskSections", () => {
  it("should list the sections in board order with their big tasks", () => {
    const sections = toTaskSections(
      toTaskTree([createTask(1, { status: "done" }), createTask(2), createTask(3, { status: "doing" })]),
    );
    expect(sections.map((section) => [section.status, section.nodes.map((node) => node.task.number)])).toEqual([
      ["todo", [2]],
      ["doing", [3]],
      ["done", [1]],
    ]);
  });
});

describe("filterTaskTree", () => {
  const roots = toTaskTree([
    createTask(1),
    createTask(2, { parentNumber: 1, assignee: LAN }),
    createTask(3, { assignee: LAN, status: "doing" }),
    createTask(4, { assignee: { ...LAN, id: "minh" } }),
  ]);

  it("should keep big tasks holding one of the viewer's tasks", () => {
    expect(filterTaskTree(roots, "mine", "lan").map((node) => node.task.number)).toEqual([1, 3]);
  });

  it("should keep big tasks still waiting for someone to claim", () => {
    expect(filterTaskTree(roots, "waiting", "lan").map((node) => node.task.number)).toEqual([1]);
  });

  it("should keep everything when not filtering", () => {
    expect(filterTaskTree(roots, "all", "lan")).toHaveLength(3);
  });
});
