// Tests which new tasks and deadlines a person is told about, and that each is told only once.
import { describe, expect, it } from "vitest";

import { format, t } from "@/lib/i18n";
import type { Task } from "@/types/task";

import { createTaskNoticeMemory, fromStoredTaskNoticeMemory, toTaskNoticeRound, type TaskNoticeViewer } from "./task-notices";

const NOW = new Date("2026-12-09T08:00:00Z");
const MEMBER: TaskNoticeViewer = { id: "lan", name: "Lan", isOwner: false };
const LAN = { id: "lan", displayName: "Lan", initial: "L", color: 0 };
const MINH = { id: "minh", displayName: "Minh", initial: "M", color: 1 };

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
    createdBy: "Owner",
    assignedBy: null,
    createdAt: "2026-12-01T00:00:00Z",
    doneAt: null,
    ...overrides,
  };
}

describe("toTaskNoticeRound", () => {
  it("should announce a task added since the last visit", () => {
    const round = toTaskNoticeRound({
      tasks: [createTask(1), createTask(2)],
      memory: { lastSeenNumber: 1, remindedKeys: [] },
      viewer: MEMBER,
      now: NOW,
    });
    expect(round.messages).toEqual([format(t.tasks.noticeCreated, { number: 2, body: "task 2" })]);
    expect(round.memory.lastSeenNumber).toBe(2);
  });

  it("should say so when the new task is given to the viewer", () => {
    const round = toTaskNoticeRound({
      tasks: [createTask(3, { assignee: LAN })],
      memory: { lastSeenNumber: 2, remindedKeys: [] },
      viewer: MEMBER,
      now: NOW,
    });
    expect(round.messages).toEqual([format(t.tasks.noticeAssignedToYou, { number: 3, body: "task 3" })]);
  });

  it("should not announce the viewer's own new task", () => {
    const round = toTaskNoticeRound({
      tasks: [createTask(2, { createdBy: "Lan" })],
      memory: { lastSeenNumber: 1, remindedKeys: [] },
      viewer: MEMBER,
      now: NOW,
    });
    expect(round.messages).toEqual([]);
  });

  it("should count several new tasks in one line instead of stacking toasts", () => {
    const tasks = [1, 2].map((number) => createTask(number));
    const round = toTaskNoticeRound({ tasks, memory: { lastSeenNumber: 0, remindedKeys: [] }, viewer: MEMBER, now: NOW });
    expect(round.messages).toEqual([format(t.tasks.noticeCreatedMany, { count: 2 })]);
  });

  it("should count several close deadlines in one line", () => {
    const tasks = [1, 2].map((number) => createTask(number, { assignee: LAN, dueAt: "2026-12-09T10:30:00Z" }));
    const round = toTaskNoticeRound({ tasks, memory: createTaskNoticeMemory(tasks), viewer: MEMBER, now: NOW });
    expect(round.messages).toEqual([format(t.tasks.noticeDueMany, { count: 2 })]);
  });

  it("should remind a deadline coming within a day only once", () => {
    const tasks = [createTask(1, { assignee: LAN, dueAt: "2026-12-09T10:30:00Z" })];
    const first = toTaskNoticeRound({ tasks, memory: createTaskNoticeMemory(tasks), viewer: MEMBER, now: NOW });
    const second = toTaskNoticeRound({ tasks, memory: first.memory, viewer: MEMBER, now: NOW });
    expect(first.messages).toEqual([format(t.tasks.noticeDueSoon, { number: 1, body: "task 1", hours: 3 })]);
    expect(second.messages).toEqual([]);
  });

  it("should remind again once the deadline passes", () => {
    const tasks = [createTask(1, { assignee: LAN, dueAt: "2026-12-09T10:30:00Z" })];
    const first = toTaskNoticeRound({ tasks, memory: createTaskNoticeMemory(tasks), viewer: MEMBER, now: NOW });
    const later = toTaskNoticeRound({ tasks, memory: first.memory, viewer: MEMBER, now: new Date("2026-12-09T11:00:00Z") });
    expect(later.messages).toEqual([format(t.tasks.noticeOverdue, { number: 1, body: "task 1" })]);
  });

  it("should leave a member out of deadlines on someone else's task", () => {
    const tasks = [createTask(1, { assignee: MINH, dueAt: "2026-12-09T10:30:00Z" })];
    const round = toTaskNoticeRound({ tasks, memory: createTaskNoticeMemory(tasks), viewer: MEMBER, now: NOW });
    expect(round.messages).toEqual([]);
  });

  it("should remind the owner of every coming deadline", () => {
    const tasks = [createTask(1, { assignee: MINH, dueAt: "2026-12-09T10:30:00Z" })];
    const owner = { id: "owner", name: "Owner", isOwner: true };
    const round = toTaskNoticeRound({ tasks, memory: createTaskNoticeMemory(tasks), viewer: owner, now: NOW });
    expect(round.messages).toHaveLength(1);
  });

  it("should ignore deadlines of finished tasks", () => {
    const tasks = [createTask(1, { assignee: LAN, status: "done", dueAt: "2026-12-09T10:30:00Z" })];
    const round = toTaskNoticeRound({ tasks, memory: createTaskNoticeMemory(tasks), viewer: MEMBER, now: NOW });
    expect(round.messages).toEqual([]);
  });
});

describe("fromStoredTaskNoticeMemory", () => {
  it("should read back a stored memory", () => {
    expect(fromStoredTaskNoticeMemory('{"lastSeenNumber":4,"remindedKeys":["a"]}')).toEqual({
      lastSeenNumber: 4,
      remindedKeys: ["a"],
    });
  });

  it("should treat malformed storage as no memory", () => {
    expect(fromStoredTaskNoticeMemory("{broken")).toBeNull();
    expect(fromStoredTaskNoticeMemory('{"lastSeenNumber":"4"}')).toBeNull();
  });
});
