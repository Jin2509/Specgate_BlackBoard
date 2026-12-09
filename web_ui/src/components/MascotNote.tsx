// Shows the SpecGate robot beside one short piece of guidance, with an optional action on the right.
import type { ReactNode } from "react";

import { MascotAvatar } from "@/components/MascotAvatar";
import { cn } from "@/utils/cn";

export function MascotNote({
  children,
  action,
  label,
  className,
}: {
  children: ReactNode;
  action?: ReactNode;
  /** Names the note for screen readers, such as "Guide". */
  label: string;
  className?: string;
}) {
  return (
    <aside
      aria-label={label}
      className={cn("flex items-start gap-3 rounded-xl border border-border bg-card px-3.5 py-3 shadow-xs", className)}
    >
      <MascotAvatar mood="happy" className="size-9 shrink-0" />
      <div className="min-w-0 flex-1 self-center text-sm leading-relaxed text-foreground">{children}</div>
      {action ? <div className="shrink-0 self-center">{action}</div> : null}
    </aside>
  );
}
