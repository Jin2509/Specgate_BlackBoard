// Renders one section of the task board (to do, in progress or done) with its icon, count, hint and big tasks.
import { Circle, CircleCheck, CircleDot, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { t } from "@/lib/i18n";
import type { TaskStatus } from "@/types/task";

const SECTION_META: Record<TaskStatus, { icon: LucideIcon; title: string; hint: string; emptyText: string }> = {
  todo: { icon: Circle, title: t.tasks.statusTodo, hint: t.tasks.sectionTodoHint, emptyText: t.tasks.sectionTodoEmpty },
  doing: { icon: CircleDot, title: t.tasks.statusDoing, hint: t.tasks.sectionDoingHint, emptyText: t.tasks.sectionDoingEmpty },
  done: { icon: CircleCheck, title: t.tasks.statusDone, hint: t.tasks.sectionDoneHint, emptyText: t.tasks.sectionDoneEmpty },
};

export function TaskSection({ status, count, children }: { status: TaskStatus; count: number; children: ReactNode }) {
  const { icon: Icon, title, hint, emptyText } = SECTION_META[status];
  const titleId = `task-section-${status}`;
  return (
    <section aria-labelledby={titleId} className="grid gap-3">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border pb-2.5">
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-border bg-card">
          <Icon aria-hidden className="size-4 text-muted-foreground" />
        </span>
        <h2 id={titleId} className="text-base font-semibold text-foreground">
          {title}
        </h2>
        <span className="tabular inline-flex h-5 min-w-6 items-center justify-center rounded-full bg-muted px-2 text-xs font-semibold text-muted-foreground">
          {count}
        </span>
        <p className="w-full text-xs text-subtle sm:w-auto sm:flex-1 sm:text-right">{hint}</p>
      </header>
      {count > 0 ? (
        <ul className="grid gap-3">{children}</ul>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-3 text-[0.8125rem] text-subtle">{emptyText}</p>
      )}
    </section>
  );
}
