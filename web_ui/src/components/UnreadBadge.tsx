// Renders the red unread badge: the number of new messages, prefixed with @ when someone named the viewer.
import { format, t } from "@/lib/i18n";
import { toBadgeCount } from "@/utils/badge-count";
import { cn } from "@/utils/cn";

export function UnreadBadge({ count, isMention, className }: { count: number; isMention: boolean; className?: string }) {
  const label = format(isMention ? t.workspace.unreadMention : t.workspace.unreadCount, { count });
  if (count <= 0) {
    return <span role="img" aria-label={label} className={cn("size-2.5 shrink-0 rounded-full bg-destructive", className)} />;
  }
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "tabular flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-destructive px-1 text-[0.625rem] leading-none font-bold text-primary-foreground",
        className,
      )}
    >
      {isMention ? "@" : null}
      {toBadgeCount(count)}
    </span>
  );
}
