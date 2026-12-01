// Labels a task form field in a readable size, with an optional "not required" tag and a character count.
import type { ReactNode } from "react";

import { Label } from "@/components/ui/Label";
import { format, t } from "@/lib/i18n";

export function TaskFieldLabel({
  htmlFor,
  isOptional = false,
  count,
  children,
}: {
  htmlFor: string;
  isOptional?: boolean;
  /** Characters typed and the limit, shown on the right so people see how much room is left. */
  count?: { length: number; max: number };
  children: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <Label htmlFor={htmlFor} className="text-base font-semibold text-foreground">
        {children}
      </Label>
      <span className="flex items-baseline gap-2 text-sm text-subtle">
        {isOptional ? <span>{t.tasks.optional}</span> : null}
        {count ? (
          <span aria-hidden className="tabular-nums">
            {format(t.tasks.bodyCounter, { count: count.length, max: count.max })}
          </span>
        ) : null}
      </span>
    </div>
  );
}
