// Renders one section of the task board (to do, in progress or done) with its count, hint and big tasks.
import type { ReactNode } from "react";

import { t } from "@/lib/i18n";
import type { TaskStatus } from "@/types/task";
import { cn } from "@/utils/cn";

const NEUTRAL_HEADING = "border-border bg-card text-foreground";

const SECTION_META: Record<TaskStatus, { title: string; hint: string; emptyText: string; headingClassName: string }> = {
  todo: {
    title: t.tasks.statusTodo,
    hint: t.tasks.sectionTodoHint,
    emptyText: t.tasks.sectionTodoEmpty,
    headingClassName: NEUTRAL_HEADING,
  },
  doing: {
    title: t.tasks.statusDoing,
    hint: t.tasks.sectionDoingHint,
    emptyText: t.tasks.sectionDoingEmpty,
    headingClassName: NEUTRAL_HEADING,
  },
  done: {
    title: t.tasks.statusDone,
    hint: t.tasks.sectionDoneHint,
    emptyText: t.tasks.sectionDoneEmpty,
    headingClassName: "border-decided-line bg-decided-soft text-decided",
  },
};

export function TaskSection({ status, count, children }: { status: TaskStatus; count: number; children: ReactNode }) {
  const { title, hint, emptyText, headingClassName } = SECTION_META[status];
  const titleId = `task-section-${status}`;
  return (
    <section aria-labelledby={titleId} className="grid gap-3">
      <header className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-4 py-2.5", headingClassName)}>
        <h2 id={titleId} className="text-base font-bold">
          {title}
        </h2>
        <span className="tabular text-base font-bold">{count}</span>
        <p className="w-full text-xs text-muted-foreground sm:w-auto sm:flex-1 sm:text-right">{hint}</p>
      </header>
      {count > 0 ? (
        <ul className="grid gap-3">{children}</ul>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-3 text-[0.8125rem] text-subtle">{emptyText}</p>
      )}
    </section>
  );
}
