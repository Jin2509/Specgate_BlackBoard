// Renders one titled part of the summary with its icon and count, in neutral colours.
import type { ReactNode } from "react";

import { BriefPartIcon } from "./BriefPartIcon";
import type { BriefPartTone } from "../utils/brief-parts";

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
      <header className="flex items-center gap-3 pb-3">
        <span className="inline-flex size-7 items-center justify-center rounded-md border border-border bg-card">
          <BriefPartIcon tone={tone} />
        </span>
        <h3 id={`${id}-title`} className="text-base font-semibold text-foreground">
          {title}
        </h3>
        <span className="tabular inline-flex h-5 min-w-6 items-center justify-center rounded-full bg-muted px-2 text-xs font-semibold text-muted-foreground">
          {count}
        </span>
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
