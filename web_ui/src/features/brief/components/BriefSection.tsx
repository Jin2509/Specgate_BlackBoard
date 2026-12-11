// Renders one titled part of the summary under a heading band coloured by what the part holds.
import type { ReactNode } from "react";

import { cn } from "@/utils/cn";

import { PART_HEADING_CLASS_NAME, type BriefPartTone } from "../utils/brief-parts";

export function BriefSection({
  id,
  title,
  count,
  tone,
  emptyText,
  children,
}: {
  id: string;
  title: string;
  count: number;
  tone: BriefPartTone;
  emptyText: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-6">
      <header className={cn("mb-3 flex items-center gap-3 rounded-lg border px-4 py-2.5", PART_HEADING_CLASS_NAME[tone])}>
        <h3 id={`${id}-title`} className="min-w-0 flex-1 text-lg font-bold">
          {title}
        </h3>
        <span className="tabular text-lg font-bold">{count}</span>
      </header>
      <div className="rounded-xl border border-border bg-card px-5 py-3">
        {count > 0 ? (
          <ul className="divide-y divide-border">{children}</ul>
        ) : (
          <p className="py-2 text-[0.8125rem] text-subtle">{emptyText}</p>
        )}
      </div>
    </section>
  );
}
