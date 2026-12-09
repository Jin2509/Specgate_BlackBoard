// Renders one numbered instruction inside a setup step, such as "1. Choose your computer".
import type { ReactNode } from "react";

export function McpSubStep({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <p className="flex items-baseline gap-2 text-sm font-semibold text-foreground">
        <span className="tabular text-subtle">{number}.</span>
        {title}
      </p>
      <div className="grid gap-2 pl-5">{children}</div>
    </div>
  );
}
