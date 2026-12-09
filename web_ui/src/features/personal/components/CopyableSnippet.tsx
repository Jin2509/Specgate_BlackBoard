// Shows a labelled command or configuration snippet with a copy button and an optional hint under it.
import type { ReactNode } from "react";

import { CopyButton } from "@/components/CopyButton";

export function CopyableSnippet({
  label,
  code,
  hint,
  testId,
}: {
  label: string;
  code: string;
  hint?: ReactNode;
  testId?: string;
}) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[0.8125rem] font-semibold text-muted-foreground">{label}</p>
        <CopyButton text={code} isIconShown={false} />
      </div>
      <pre
        data-testid={testId}
        className="overflow-x-auto rounded-md border border-border bg-muted px-3 py-2 font-mono text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap text-foreground"
      >
        {code}
      </pre>
      {hint ? <p className="text-xs leading-relaxed text-subtle">{hint}</p> : null}
    </div>
  );
}
