// Lists, above the board, the deadlines the viewer should act on: passed ones first, then those due within a day.
import { BellRing } from "lucide-react";

import { format, t } from "@/lib/i18n";
import { cn } from "@/utils/cn";

import type { TaskView } from "../types/task-view";

export function TaskDueReminder({ tasks }: { tasks: TaskView[] }) {
  const urgentTasks = [
    ...tasks.filter((task) => task.deadlineTone === "overdue"),
    ...tasks.filter((task) => task.deadlineTone === "soon"),
  ];
  if (urgentTasks.length === 0) return null;
  return (
    <section
      aria-labelledby="task-due-reminder-title"
      className="mb-6 rounded-xl border border-border bg-card px-4 py-3.5 shadow-xs"
    >
      <h2 id="task-due-reminder-title" className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <BellRing aria-hidden className="size-4 text-muted-foreground" />
        {format(t.tasks.reminderTitle, { count: urgentTasks.length })}
      </h2>
      <ul className="mt-2.5 grid gap-1.5">
        {urgentTasks.map((task) => {
          const isOverdue = task.deadlineTone === "overdue";
          return (
            <li key={task.id} className="flex flex-wrap items-baseline gap-x-2 text-[0.8125rem]">
              <span className="tabular font-mono text-xs text-subtle">{format(t.tasks.number, { number: task.number })}</span>
              <span className="min-w-0 flex-1 text-foreground">{task.body}</span>
              <span className={cn("text-xs whitespace-nowrap", isOverdue ? "font-semibold text-rejected" : "text-proposed")}>
                {format(isOverdue ? t.tasks.dueOverdue : t.tasks.dueSoon, { time: task.dueLabel })}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
