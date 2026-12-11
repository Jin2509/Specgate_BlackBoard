"use client";
// Shows a long message as one short line with a button to read the rest.
import { useState } from "react";

import { t } from "@/lib/i18n";
import { cn } from "@/utils/cn";

export const COLLAPSED_LENGTH_MAX = 60;

export function ExpandableText({ text, className }: { text: string; className?: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const firstLine = text.split("\n")[0];
  const isLong = firstLine.length > COLLAPSED_LENGTH_MAX || firstLine !== text;
  const preview = `${firstLine.slice(0, COLLAPSED_LENGTH_MAX).trimEnd()}…`;

  return (
    <p className={cn("min-w-0 wrap-anywhere", isExpanded && "whitespace-pre-line", className)}>
      {isLong && !isExpanded ? preview : text}
      {isLong ? (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((wasExpanded) => !wasExpanded)}
          className="ml-1.5 inline-block rounded font-semibold whitespace-nowrap text-primary-strong not-italic hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {isExpanded ? t.common.showLess : t.common.showMore}
        </button>
      ) : null}
    </p>
  );
}
