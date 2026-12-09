// Renders one joined shared workspace on the home overview: its role, what is new in it and a link to open it.
import { ArrowRight, Clock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { UnreadBadge } from "@/components/UnreadBadge";
import { format, t } from "@/lib/i18n";
import type { RailWorkspace } from "@/types/workspace";
import { cn } from "@/utils/cn";

const CARD_CLASS_NAME =
  "group flex w-full flex-col gap-3 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/40 hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function WorkspaceCard({
  workspace,
  href,
  isLastOpened,
}: {
  workspace: RailWorkspace;
  href: string;
  isLastOpened: boolean;
}) {
  return (
    <Link href={href} aria-label={format(t.home.workWithNamedTeam, { name: workspace.name })} className={CARD_CLASS_NAME}>
      <CardHeader short={workspace.short} name={workspace.name}>
        <Chip>{workspace.role === "owner" ? t.home.roleOwner : t.home.roleMember}</Chip>
        {isLastOpened ? <Chip isHighlighted>{t.home.lastOpened}</Chip> : null}
      </CardHeader>
      <WorkspaceActivity workspace={workspace} />
      <span className="mt-auto inline-flex items-center gap-1 text-[0.8125rem] font-medium text-primary">
        {t.home.openWorkspace}
        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

export function PendingWorkspaceCard({ name, short, href }: { name: string; short: string; href: string }) {
  return (
    <Link href={href} aria-label={format(t.home.pendingJoinLink, { name })} className={cn(CARD_CLASS_NAME, "border-dashed")}>
      <CardHeader short={short} name={name} isPending />
      <p className="inline-flex items-center gap-1.5 text-[0.8125rem] text-proposed">
        <Clock className="size-3.5" />
        {t.home.pendingJoinStatus}
      </p>
    </Link>
  );
}

function CardHeader({
  short,
  name,
  isPending = false,
  children,
}: {
  short: string;
  name: string;
  isPending?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl text-[0.9375rem] font-bold",
          isPending ? "bg-proposed-soft text-proposed" : "bg-rail text-rail-foreground",
        )}
      >
        {short}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.9375rem] font-semibold text-foreground" title={name}>
          {name}
        </p>
        {children ? <div className="mt-1 flex flex-wrap gap-1.5">{children}</div> : null}
      </div>
    </div>
  );
}

function Chip({ isHighlighted = false, children }: { isHighlighted?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[0.6875rem] font-medium",
        isHighlighted ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

function WorkspaceActivity({ workspace }: { workspace: RailWorkspace }) {
  const unreadCount = workspace.unreadCount ?? 0;
  const pendingCount = workspace.pendingRequests ?? 0;
  const hasUnread = Boolean(workspace.unread || workspace.mentioned);
  if (!hasUnread && pendingCount === 0) {
    return <p className="text-[0.8125rem] text-subtle">{t.home.upToDate}</p>;
  }
  return (
    <ul className="flex flex-col gap-1 text-[0.8125rem] text-foreground">
      {hasUnread ? (
        <li className="flex items-center gap-2">
          <UnreadBadge count={unreadCount} isMention={Boolean(workspace.mentioned)} />
          {toUnreadSummary(Boolean(workspace.mentioned), unreadCount)}
        </li>
      ) : null}
      {pendingCount > 0 ? (
        <li className="flex items-center gap-2">
          <span
            aria-label={format(t.workspace.pendingCount, { count: pendingCount })}
            className="tabular flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-destructive px-1 text-[0.625rem] font-bold text-primary-foreground"
          >
            {pendingCount}
          </span>
          {format(t.home.pendingSummary, { count: pendingCount })}
        </li>
      ) : null}
    </ul>
  );
}

function toUnreadSummary(isMentioned: boolean, unreadCount: number): string {
  if (isMentioned) return t.home.mentionSummary;
  if (unreadCount <= 0) return t.home.unreadDot;
  return format(t.home.unreadSummary, { count: unreadCount });
}
