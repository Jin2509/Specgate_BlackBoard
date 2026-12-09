// Shows the tasks that carry out a decided idea, how many are done, and the owner's button to add one.
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { format, t } from "@/lib/i18n";
import type { BoardCard } from "@/types/board";
import type { TaskStatus } from "@/types/task";
import { cn } from "@/utils/cn";

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: t.tasks.statusTodo,
  doing: t.tasks.statusDoing,
  done: t.tasks.statusDone,
};

export function IdeaWork({
  card,
  tasksHref,
  onCreateTask,
}: {
  card: BoardCard;
  tasksHref: string;
  /** Present for the owner only. */
  onCreateTask?: () => void;
}) {
  const tasks = card.tasks ?? [];
  const progress = card.progress ?? { total: tasks.length, done: 0 };

  return (
    <div className="mt-3 grid gap-2 border-t border-border pt-3" aria-label={format(t.board.workLabel, { number: card.number })}>
      <p className="text-xs font-medium text-muted-foreground">
        {progress.total > 0 ? format(t.board.workProgress, { done: progress.done, total: progress.total }) : t.board.workNone}
      </p>
      {tasks.length > 0 ? (
        <ul className="grid gap-1">
          {tasks.map((task) => (
            <li key={task.number} className="flex items-baseline gap-2 text-xs">
              <span className="tabular shrink-0 font-mono text-subtle">#{task.number}</span>
              <span
                className={cn("min-w-0 flex-1 truncate text-foreground", task.status === "done" && "text-subtle line-through")}
              >
                {task.body}
              </span>
              <span className="shrink-0 text-subtle">{STATUS_LABELS[task.status]}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {onCreateTask ? (
          <Button size="sm" variant="secondary" onClick={onCreateTask}>
            {t.board.createTask}
          </Button>
        ) : null}
        {tasks.length > 0 ? (
          <Link href={tasksHref} className="text-xs font-medium text-primary-strong hover:underline">
            {t.board.openTasks}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
