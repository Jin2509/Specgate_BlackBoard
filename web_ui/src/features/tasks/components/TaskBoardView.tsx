"use client";
// Renders the task board in to do, in progress and done sections: the owner adds, edits and locks, members claim tasks.
import { ClipboardList, Lock, LockOpen, Plus } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageBody } from "@/components/PageBody";
import { PageHeader } from "@/components/PageHeader";
import { PageLayout } from "@/components/PageLayout";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { Task } from "@/types/task";
import type { TeamMember } from "@/types/workspace";
import { toContentWidthClassName } from "@/utils/content-width";

import { TaskAssignHint } from "./TaskAssignHint";
import { TaskCreateDialog } from "./TaskCreateDialog";
import { TaskDueReminder } from "./TaskDueReminder";
import { TaskFormDialog } from "./TaskFormDialog";
import { TaskNode, type TaskNodeActions, type TaskTreeControls } from "./TaskNode";
import { TaskSection } from "./TaskSection";
import {
  claimTask,
  createTaskComment,
  deleteTask,
  releaseTask,
  updateTask,
  updateTaskItemLock,
  updateTaskLock,
  updateTaskStatus,
  type TaskOutcome,
} from "../api/task-actions";
import type { TaskView } from "../types/task-view";
import { toAssigneeOptions } from "../utils/assignee-options";
import { filterTaskTree, toTaskSections, type TaskFilter } from "../utils/task-sections";
import { TASK_MAX_DEPTH, toTaskTree, type TaskTreeNode } from "../utils/task-tree";

const FILTER_LABELS: Record<TaskFilter, string> = {
  all: t.tasks.filterAll,
  mine: t.tasks.filterMine,
  waiting: t.tasks.filterWaiting,
};

export function TaskBoardView({
  workspaceId,
  board,
  members,
  viewerId,
  isOwner,
  joinCode,
  guide,
}: {
  workspaceId: string;
  board: { locked: boolean; tasks: TaskView[] };
  members: TeamMember[];
  viewerId: string;
  isOwner: boolean;
  joinCode: string | null;
  /** The mascot's tip for this page, rendered on the server; it replaces the plain hint line. */
  guide?: ReactNode;
}) {
  // undefined: no dialog; null: a new top-level task; a number: a subtask of that task.
  const [creatingUnder, setCreatingUnder] = useState<number | null | undefined>(undefined);
  const [collapsedNumbers, setCollapsedNumbers] = useState<ReadonlySet<number>>(new Set());
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [isPending, startTransition] = useTransition();
  const tree = toTaskTree(board.tasks);
  const sections = toTaskSections(filterTaskTree(tree, filter, viewerId));
  const filterOptions = (["all", "mine", "waiting"] as const).map((value) => ({
    value,
    label: `${FILTER_LABELS[value]} · ${filterTaskTree(tree, value, viewerId).length}`,
  }));
  // The owner watches every deadline; a member those of their own tasks and of tasks nobody has claimed.
  const watchedTasks = board.tasks.filter((task) => isOwner || !task.assignee || task.assignee.id === viewerId);
  const canChangeBoard = !board.locked;
  const canManage = isOwner && canChangeBoard;
  const countOf = (status: Task["status"]) => board.tasks.filter((task) => task.status === status).length;
  const mineCount = board.tasks.filter((task) => task.status !== "done" && task.assignee?.id === viewerId).length;
  const overdueCount = board.tasks.filter((task) => task.deadlineTone === "overdue").length;

  function runUpdate(update: () => Promise<TaskOutcome>, onSuccess?: () => void) {
    startTransition(async () => {
      const outcome = await update();
      if (!outcome.ok) return showErrorToast(outcome.error);
      onSuccess?.();
    });
  }

  function toActions({ task, depth }: TaskTreeNode<TaskView>): TaskNodeActions {
    const isMine = task.assignee?.id === viewerId;
    const isOpen = task.status !== "done";
    // Who does what is frozen by either lock; progress is not.
    const isFrozen = board.locked || task.locked;
    const canManageTask = isOwner && !isFrozen;
    const run = (update: () => Promise<TaskOutcome>) => () => runUpdate(update);
    return {
      onClaim: !task.assignee && isOpen && !isFrozen ? run(() => claimTask(workspaceId, task.number)) : undefined,
      onRelease: isMine && isOpen && !isFrozen ? run(() => releaseTask(workspaceId, task.number)) : undefined,
      onStart:
        task.status === "todo" && task.assignee && (isMine || canManageTask)
          ? run(() => updateTaskStatus(workspaceId, task.number, "doing"))
          : undefined,
      onAssign:
        canManageTask && isOpen
          ? (assigneeId) => runUpdate(() => updateTask({ workspaceId, number: task.number, body: task.body, assigneeId }))
          : undefined,
      onToggleDone:
        isMine || (isOwner && !board.locked)
          ? run(() => updateTaskStatus(workspaceId, task.number, isOpen ? "done" : "doing"))
          : undefined,
      onToggleLock: isOwner ? run(() => updateTaskItemLock(workspaceId, task.number, !task.locked)) : undefined,
      onAddChild: canManageTask && depth < TASK_MAX_DEPTH ? () => setCreatingUnder(task.number) : undefined,
      onEdit: canManageTask ? () => setEditingTask(task) : undefined,
      onDelete: canManageTask ? () => setDeletingTask(task) : undefined,
    };
  }

  const controls: TaskTreeControls = {
    toActions,
    isPending,
    onCreateComment: (taskNumber, text) => createTaskComment(workspaceId, taskNumber, text),
    assigneeOptions: toAssigneeOptions(members, viewerId),
    isCollapsed: (taskNumber) => collapsedNumbers.has(taskNumber),
    onToggleCollapsed: (taskNumber) =>
      setCollapsedNumbers((current) => {
        const next = new Set(current);
        if (!next.delete(taskNumber)) next.add(taskNumber);
        return next;
      }),
  };

  return (
    <PageLayout>
      <PageHeader
        icon={<ClipboardList />}
        title={t.tasks.pageTitle}
        meta={
          format(t.tasks.pageMeta, {
            todo: countOf("todo"),
            doing: countOf("doing"),
            done: countOf("done"),
            mine: mineCount,
          }) + (overdueCount ? format(t.tasks.overdueMeta, { count: overdueCount }) : "")
        }
        actions={
          isOwner ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={() => runUpdate(() => updateTaskLock(workspaceId, !board.locked))}
              >
                {board.locked ? <LockOpen /> : <Lock />}
                <span className="@max-2xl/header:sr-only">{board.locked ? t.tasks.unlock : t.tasks.lock}</span>
              </Button>
              {canManage ? (
                <Button size="sm" onClick={() => setCreatingUnder(null)}>
                  <Plus /> {t.tasks.add}
                </Button>
              ) : null}
            </>
          ) : null
        }
      />

      <PageBody>
        <div className={toContentWidthClassName("wide")}>
          {guide}
          {board.locked ? null : (
            <TaskAssignHint
              hasGuide={guide !== undefined}
              isOwner={isOwner}
              memberCount={members.length}
              joinCode={joinCode}
              requestsHref={`/w/${workspaceId}/requests`}
            />
          )}
          {board.locked ? (
            <p
              role="status"
              className="mb-4 flex items-start gap-2 rounded-lg bg-proposed-soft px-3.5 py-2.5 text-sm text-foreground"
            >
              <Lock className="mt-0.5 size-4 shrink-0 text-proposed" /> {t.tasks.lockedNotice}
            </p>
          ) : null}
          <TaskDueReminder tasks={watchedTasks} />
          {tree.length > 0 ? (
            <SegmentedControl
              aria-label={t.tasks.filterLabel}
              value={filter}
              onChange={setFilter}
              options={filterOptions}
              className="mb-6 inline-flex flex-wrap gap-0.5 p-0.5"
              itemClassName="px-3 py-1.5 text-[0.8125rem]"
            />
          ) : null}
          <div className="grid gap-8">
            {sections.map((section) => (
              <TaskSection key={section.status} status={section.status} count={section.nodes.length}>
                {section.nodes.map((node) => (
                  <TaskNode key={node.task.id} node={node} controls={controls} />
                ))}
              </TaskSection>
            ))}
          </div>
        </div>
      </PageBody>

      {creatingUnder !== undefined && canManage ? (
        <TaskCreateDialog
          workspaceId={workspaceId}
          members={members}
          viewerId={viewerId}
          parentNumber={creatingUnder}
          onOpenChange={(isOpen) => (isOpen ? null : setCreatingUnder(undefined))}
        />
      ) : null}
      {editingTask ? (
        <TaskFormDialog
          key={editingTask.id}
          workspaceId={workspaceId}
          members={members}
          viewerId={viewerId}
          task={editingTask}
          isOpen
          onOpenChange={(isOpen) => (isOpen ? null : setEditingTask(null))}
          onSave={() => setEditingTask(null)}
        />
      ) : null}
      <ConfirmDialog
        isOpen={deletingTask !== null}
        onOpenChange={(isOpen) => (isOpen ? null : setDeletingTask(null))}
        title={format(t.tasks.deleteTitle, { number: deletingTask?.number ?? "" })}
        description={t.tasks.deleteConfirm}
        confirmLabel={t.common.delete}
        isPending={isPending}
        onConfirm={() => {
          if (!deletingTask) return;
          runUpdate(
            () => deleteTask(workspaceId, deletingTask.number),
            () => setDeletingTask(null),
          );
        }}
      />
    </PageLayout>
  );
}
