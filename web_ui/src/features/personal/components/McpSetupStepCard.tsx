// Frames the current setup step: its number and title on top, its instructions, and the back and next buttons below.
import type { ReactNode } from "react";

import { format, t } from "@/lib/i18n";

export function McpSetupStepCard({
  number,
  total,
  title,
  summary,
  actions,
  children,
}: {
  number: number;
  total: number;
  title: string;
  summary: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const titleId = `mcp-setup-step-${number}-title`;
  return (
    <section aria-labelledby={titleId} className="rounded-xl border border-border bg-card">
      <header className="border-b border-border px-5 py-4">
        <p className="text-xs font-semibold text-subtle">{format(t.mcpGuide.stepCounter, { current: number, total })}</p>
        <h3 id={titleId} className="mt-0.5 text-base font-semibold text-foreground">
          {title}
        </h3>
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">{summary}</p>
      </header>
      <div className="grid gap-5 px-5 py-5">{children}</div>
      {actions ? (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3">{actions}</footer>
      ) : null}
    </section>
  );
}
