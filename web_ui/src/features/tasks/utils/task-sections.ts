// Sorts the task tree into the board's three sections and narrows it to the tasks a person wants to see.
import type { Task, TaskStatus } from "@/types/task";

import type { TaskTreeNode } from "./task-tree";

export const TASK_SECTION_ORDER: readonly TaskStatus[] = ["todo", "doing", "done"];

/** All tasks, the viewer's own, or the ones still waiting for someone to claim them. */
export type TaskFilter = "all" | "mine" | "waiting";

export interface TaskSection<TTask extends Task = Task> {
  status: TaskStatus;
  nodes: TaskTreeNode<TTask>[];
}

function hasTaskInTree<TTask extends Task>(node: TaskTreeNode<TTask>, predicate: (task: TTask) => boolean): boolean {
  return predicate(node.task) || node.children.some((child) => hasTaskInTree(child, predicate));
}

/**
 * A big task sits where its work stands: done once it is marked done, in progress as soon as it or any task under
 * it has started, otherwise still to do.
 */
export function toSectionStatus(node: TaskTreeNode): TaskStatus {
  if (node.task.status === "done") return "done";
  const hasStarted = hasTaskInTree(node, (task) => task.status !== "todo");
  return hasStarted ? "doing" : "todo";
}

export function toTaskSections<TTask extends Task>(roots: readonly TaskTreeNode<TTask>[]): TaskSection<TTask>[] {
  return TASK_SECTION_ORDER.map((status) => ({
    status,
    nodes: roots.filter((node) => toSectionStatus(node) === status),
  }));
}

/** Keeps every big task with at least one matching task inside it, so a match is always seen in its context. */
export function filterTaskTree<TTask extends Task>(
  roots: readonly TaskTreeNode<TTask>[],
  filter: TaskFilter,
  viewerId: string,
): TaskTreeNode<TTask>[] {
  if (filter === "all") return [...roots];
  const isMatch =
    filter === "mine"
      ? (task: TTask) => task.assignee?.id === viewerId
      : (task: TTask) => task.assignee === null && task.status !== "done";
  return roots.filter((node) => hasTaskInTree(node, isMatch));
}
