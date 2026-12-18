// Renders one card of the idea board: number, body, speakers, reason, who decided and its comment count.
import { MessageSquare, Terminal, User } from "lucide-react";
import type { ReactNode } from "react";

import { format, t } from "@/lib/i18n";
import type { BoardCard } from "@/types/board";
import { cn } from "@/utils/cn";
import { IDEA_STATUS_META } from "@/utils/status-meta";

export function toCardFooter(card: BoardCard, isCompact: boolean): string {
  if (card.decidedBy && card.status) {
    const verb = IDEA_STATUS_META[card.status].verb;
    const decided = format(t.board.decidedFooter, {
      name: card.deciderName ?? "",
      verb,
      time: card.decidedAtLabel ?? "",
    }).replace(/, $/, "");
    // Credit whoever raised the idea, or whose messages it was rewritten from, when that is not the decider.
    return card.authorName && card.authorName !== card.deciderName ? `${card.authorName} · ${decided}` : decided;
  }
  return isCompact ? card.authorName : `${card.authorName}, ${card.atLabel}`;
}

function AuthorIcon({ kind }: { kind: BoardCard["createdBy"]["kind"] }) {
  if (kind === "agent") return <Terminal className="size-3" />;
  return <User className="size-3" />;
}

export function BoardItemCard({
  card,
  isCompact = false,
  onClick,
  footer,
  className,
}: {
  card: BoardCard;
  isCompact?: boolean;
  onClick?: () => void;
  /** Extra content under the card, outside its clickable part. */
  footer?: ReactNode;
  className?: string;
}) {
  const status = card.kind === "idea" ? card.status : null;
  const isRejected = status === "rejected";
  const padding = isCompact ? "px-2 py-1.5" : "p-3";

  const content = (
    <>
      <p
        className={cn(
          isCompact ? "line-clamp-2 text-[0.8125rem] leading-snug text-muted-foreground" : "text-sm leading-snug text-foreground",
          isRejected && "text-subtle line-through",
        )}
      >
        {!isCompact && card.kind === "idea" ? <span className="mr-1.5 font-mono text-xs text-subtle">#{card.number}</span> : null}
        {card.parts?.length ? null : card.body}
      </p>

      {card.parts?.length ? (
        <ul className={cn("space-y-1", isCompact ? "text-[0.8125rem]" : "text-sm")}>
          {card.parts.map((part, index) => (
            <li key={index} className={cn(isCompact && "line-clamp-2", isRejected && "text-subtle line-through")}>
              <span className="font-medium text-muted-foreground">{part.speaker}: </span>
              {part.text}
            </li>
          ))}
        </ul>
      ) : null}

      {card.reason && status ? (
        <p className={cn("text-xs leading-relaxed text-subtle", isCompact ? "mt-0.5 line-clamp-1" : "mt-2")}>
          <span className="font-medium text-muted-foreground">{t.board.reasonLabel}</span> {card.reason}
        </p>
      ) : null}

      <div className={cn("flex flex-wrap items-center gap-1.5 text-[0.6875rem] text-subtle", isCompact ? "mt-0.5" : "mt-2")}>
        <AuthorIcon kind={card.createdBy.kind} />
        <span className="min-w-0 flex-1">{toCardFooter(card, isCompact)}</span>
        {card.commentCount !== undefined && !isCompact ? (
          <span className="ml-auto inline-flex items-center gap-1">
            <MessageSquare className="size-3" aria-hidden />
            {format(t.board.commentCount, { count: card.commentCount })}
          </span>
        ) : null}
        {card.hasUnread ? (
          <span className="inline-flex items-center gap-1 font-semibold text-primary-strong">
            <span className="size-2 rounded-full bg-primary" aria-hidden />
            {t.board.unread}
          </span>
        ) : null}
      </div>
    </>
  );
  const frame = cn("w-full text-left", isCompact ? "rounded" : "rounded-lg bg-card", className);

  if (!onClick) {
    return (
      <div className={cn(frame, padding)}>
        {content}
        {footer}
      </div>
    );
  }
  return (
    <div className={cn(frame, "border border-border shadow-xs transition-colors hover:border-ring")}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "block w-full cursor-pointer rounded-lg text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          padding,
        )}
      >
        {content}
      </button>
      {footer ? <div className="px-3 pb-3">{footer}</div> : null}
    </div>
  );
}
