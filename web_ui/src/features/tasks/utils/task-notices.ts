// Decides which task board notices a person has not seen yet: new tasks, deadlines coming soon and passed deadlines.
import { format, t } from "@/lib/i18n";
import type { Task } from "@/types/task";

import { toDeadlineTone } from "./deadline";

const HOUR_MS = 60 * 60 * 1000;
/** Past this many notices of one kind, a single line counts them, so a round never stacks up toasts. */
const LISTED_NOTICE_MAX = 1;

/** What this browser already told the person about one workspace's board. */
export interface TaskNoticeMemory {
  /** The highest task number already announced; tasks numbered above it are new. */
  lastSeenNumber: number;
  /** `<taskId>:<dueAt>:<tone>` of every deadline already reminded, so a changed deadline is reminded again. */
  remindedKeys: string[];
}

export interface TaskNoticeViewer {
  id: string;
  /** The viewer's name in this workspace, which is how the board names who created a task. */
  name: string;
  isOwner: boolean;
}

export interface TaskNoticeRound {
  messages: string[];
  memory: TaskNoticeMemory;
}

function toHighestNumber(tasks: readonly Task[]): number {
  return tasks.reduce((highest, task) => Math.max(highest, task.number), 0);
}

/** A first visit starts from the board as it is, so nobody is greeted with every task ever added. */
export function createTaskNoticeMemory(tasks: readonly Task[]): TaskNoticeMemory {
  return { lastSeenNumber: toHighestNumber(tasks), remindedKeys: [] };
}

function toCreatedMessages(tasks: readonly Task[], viewer: TaskNoticeViewer): string[] {
  if (tasks.length > LISTED_NOTICE_MAX) return [format(t.tasks.noticeCreatedMany, { count: tasks.length })];
  return tasks.map((task) =>
    format(task.assignee?.id === viewer.id ? t.tasks.noticeAssignedToYou : t.tasks.noticeCreated, {
      number: task.number,
      body: task.body,
    }),
  );
}

/** The owner hears of every deadline; a member of their own tasks and of tasks nobody has claimed yet. */
function isWatchedBy(task: Task, viewer: TaskNoticeViewer): boolean {
  return viewer.isOwner || task.assignee === null || task.assignee.id === viewer.id;
}

function toDueMessage(task: Task, tone: "soon" | "overdue", now: Date): string {
  if (tone === "overdue") return format(t.tasks.noticeOverdue, { number: task.number, body: task.body });
  const hoursLeft = Math.max(1, Math.ceil((new Date(task.dueAt ?? now).getTime() - now.getTime()) / HOUR_MS));
  return format(t.tasks.noticeDueSoon, { number: task.number, body: task.body, hours: hoursLeft });
}

export function toTaskNoticeRound({
  tasks,
  memory,
  viewer,
  now,
}: {
  tasks: readonly Task[];
  memory: TaskNoticeMemory;
  viewer: TaskNoticeViewer;
  now: Date;
}): TaskNoticeRound {
  const createdTasks = tasks.filter((task) => task.number > memory.lastSeenNumber && task.createdBy !== viewer.name);
  const reminded = new Set(memory.remindedKeys);
  const dueTasks: { task: Task; tone: "soon" | "overdue"; key: string }[] = [];
  const liveKeys: string[] = [];
  for (const task of tasks) {
    if (!task.dueAt || !isWatchedBy(task, viewer)) continue;
    const tone = toDeadlineTone(task.dueAt, task.status, now);
    if (tone !== "soon" && tone !== "overdue") continue;
    const key = `${task.id}:${task.dueAt}:${tone}`;
    liveKeys.push(key);
    if (!reminded.has(key)) dueTasks.push({ task, tone, key });
  }
  const dueMessages =
    dueTasks.length > LISTED_NOTICE_MAX
      ? [format(t.tasks.noticeDueMany, { count: dueTasks.length })]
      : dueTasks.map(({ task, tone }) => toDueMessage(task, tone, now));
  return {
    messages: [...toCreatedMessages(createdTasks, viewer), ...dueMessages],
    // Keys of deadlines that moved, were met or were deleted are dropped, so the memory never grows without bound.
    memory: { lastSeenNumber: Math.max(memory.lastSeenNumber, toHighestNumber(tasks)), remindedKeys: liveKeys },
  };
}

/** Reads a remembered memory back; anything malformed counts as none, so the next round starts fresh. */
export function fromStoredTaskNoticeMemory(stored: string | null): TaskNoticeMemory | null {
  if (!stored) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { lastSeenNumber, remindedKeys } = parsed as Partial<TaskNoticeMemory>;
    if (typeof lastSeenNumber !== "number" || !Array.isArray(remindedKeys)) return null;
    return { lastSeenNumber, remindedKeys: remindedKeys.filter((key) => typeof key === "string") };
  } catch {
    // Unreadable JSON is treated as no memory at all.
    return null;
  }
}
