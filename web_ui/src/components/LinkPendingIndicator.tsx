"use client";
// Shows a thin sliding bar under a clicked link while the page it opens is still loading.
import { useLinkStatus } from "next/link";

import { cn } from "@/utils/cn";

/** Must be rendered inside a `<Link>` whose box is `relative`; it takes no space, so the link never shifts. */
export function LinkPendingIndicator({ className }: { className?: string }) {
  const { pending: isPending } = useLinkStatus();
  return (
    <span
      aria-hidden
      data-pending={isPending ? "" : undefined}
      className={cn(
        "link-pending pointer-events-none absolute inset-x-1.5 bottom-0 h-0.5 overflow-hidden rounded-full",
        className,
      )}
    />
  );
}
