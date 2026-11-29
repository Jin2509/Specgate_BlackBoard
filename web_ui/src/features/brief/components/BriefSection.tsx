// Renders one titled card of the summary with its count, coloured by what the ideas in it have become.
import type { ReactNode } from "react";

import { cn } from "@/utils/cn";
import { TONE_CLASSES, type Tone } from "@/utils/tone";

export function BriefSection({
  id,
  icon,
  title,
  count,
  tone,
  emptyText,
  children,
}: {
  id: string;
  icon: ReactNode;
  title: string;
  count: number;
  tone: Tone;
  emptyText: string;
  children: ReactNode;
}) {
  const toneClasses = TONE_CLASSES[tone];
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-4 overflow-hidden rounded-xl border border-border bg-card"
    >
      <h3
        id={`${id}-title`}
        className={cn(
          "flex items-center gap-2 border-b border-border px-5 py-3 text-sm font-semibold [&_svg]:size-4",
          toneClasses.text,
        )}
      >
        <span className={cn("flex size-6 items-center justify-center rounded-md", toneClasses.soft)}>{icon}</span>
        {title}
        <span className="tabular ml-auto text-xs font-medium text-subtle">{count}</span>
      </h3>
      <div className="px-5 py-4">
        {count > 0 ? (
          <ul className="divide-y divide-border">{children}</ul>
        ) : (
          <p className="text-[0.8125rem] text-subtle">{emptyText}</p>
        )}
      </div>
    </section>
  );
}
