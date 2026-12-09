// Renders one idea of the summary: its number, words, decision reason, people behind it and progress of its tasks.
import Link from "next/link";

import { format, t } from "@/lib/i18n";
import type { IdeaProgress } from "@/types/board";
import { cn } from "@/utils/cn";

export function BriefRow({
  number,
  body,
  reason,
  people,
  progress,
  tasksHref,
  isMuted = false,
}: {
  number?: number;
  body: string;
  reason?: string | null;
  people?: string;
  /** Decided ideas only: how many of the tasks that carry it out are done. */
  progress?: IdeaProgress | null;
  tasksHref?: string;
  isMuted?: boolean;
}) {
  return (
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-3 py-4 first:pt-1 last:pb-1">
      {number !== undefined ? (
        <span className="tabular pt-0.5 font-mono text-xs font-medium text-subtle">#{number}</span>
      ) : (
        <span aria-hidden className="mt-2.5 ml-1 block size-1.5 rounded-full bg-subtle" />
      )}
      <div className="min-w-0">
        <p className={cn("text-[0.9375rem] leading-relaxed", isMuted ? "text-muted-foreground" : "text-foreground")}>{body}</p>
        {reason ? (
          <p className="mt-2 rounded-md bg-muted/70 px-3 py-2 text-[0.8125rem] leading-relaxed text-muted-foreground">
            <span className="mr-1.5 font-semibold text-foreground">{t.brief.reasonLabel}</span>
            {reason}
          </p>
        ) : null}
        {people ? <p className="mt-2 text-xs text-subtle">{people}</p> : null}
        {progress ? (
          <p className="mt-1.5 text-xs font-medium text-muted-foreground">
            {progress.total > 0 && tasksHref ? (
              <Link href={tasksHref} className="hover:text-foreground hover:underline">
                {format(t.brief.progress, { done: progress.done, total: progress.total })}
              </Link>
            ) : (
              t.brief.noTasks
            )}
          </p>
        ) : null}
      </div>
    </li>
  );
}
