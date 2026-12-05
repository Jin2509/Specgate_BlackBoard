// Renders one sidebar navigation link with an icon and an optional count or red unread badge.
import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/utils/cn";

import { LinkPendingIndicator } from "./LinkPendingIndicator";
import { UnreadBadge } from "./UnreadBadge";

/** `mention` marks the badge: someone named the viewer in an unread message. */
export interface NavItemDot {
  kind: "unread" | "mention";
  count: number;
}

export function NavItem({
  href,
  isActive,
  icon,
  count,
  isCountUrgent,
  dot,
  children,
}: {
  href: string;
  isActive: boolean;
  icon: ReactNode;
  count?: number;
  isCountUrgent?: boolean;
  dot?: NavItemDot;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex h-8 items-center gap-1.5 rounded px-2 text-[0.9375rem] font-medium transition-colors [&>svg]:size-5 [&>svg]:shrink-0",
        isActive
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-sidebar-foreground hover:bg-hover hover:text-muted-foreground",
        "[&>svg]:text-subtle",
      )}
    >
      {icon}
      <span className={cn("truncate", dot && !isActive && "font-semibold text-sidebar-accent-foreground")}>{children}</span>
      {dot ? <UnreadBadge count={dot.count} isMention={dot.kind === "mention"} className="ml-auto" /> : null}
      {count !== undefined && count > 0 ? (
        <span
          className={cn(
            "tabular ml-auto text-xs",
            isCountUrgent
              ? "flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 font-bold text-primary-foreground"
              : "text-subtle",
          )}
        >
          {count}
        </span>
      ) : null}
      <LinkPendingIndicator />
    </Link>
  );
}
