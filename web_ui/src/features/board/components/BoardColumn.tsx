// Renders one status column of the idea board; decided ideas show the work that carries them out.
import { CommentThread } from "@/components/CommentThread";
import { format, t } from "@/lib/i18n";
import type { BoardCard, IdeaStatus } from "@/types/board";
import { cn } from "@/utils/cn";
import { IDEA_HEADING_CLASS_NAME, IDEA_STATUS_META } from "@/utils/status-meta";

import { BoardItemCard } from "./BoardItemCard";
import { IdeaWork } from "./IdeaWork";

export function BoardColumn({
  status,
  cards,
  tasksHref,
  onSelect,
  onCreateTask,
  onCreateComment,
}: {
  status: IdeaStatus;
  cards: BoardCard[];
  tasksHref: string;
  /** Owner only: open the decision dialog of an idea still open. */
  onSelect?: (cardId: string) => void;
  /** Owner only: add a task that carries out a decided idea. */
  onCreateTask?: (card: BoardCard) => void;
  onCreateComment: (number: number, text: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const isOpen = status === "proposed" || status === "discussing";
  const canDecide = isOpen && onSelect !== undefined;

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h2
        className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold", IDEA_HEADING_CLASS_NAME[status])}
      >
        {IDEA_STATUS_META[status].label} ({cards.length})
      </h2>
      {isOpen && !canDecide && cards.length > 0 ? <p className="px-1 text-xs text-subtle">{t.board.waitingOwner}</p> : null}
      {cards.map((card) => (
        <div key={card.id} className="grid gap-1.5">
          <BoardItemCard
            card={card}
            onClick={canDecide ? () => onSelect?.(card.id) : undefined}
            className={status === "decided" ? "border border-border" : undefined}
            footer={
              status === "decided" ? (
                <IdeaWork card={card} tasksHref={tasksHref} onCreateTask={onCreateTask ? () => onCreateTask(card) : undefined} />
              ) : null
            }
          />
          <CommentThread
            target={format(t.comments.idea, { number: card.number })}
            comments={card.comments ?? []}
            onCreate={status === "discussing" ? (text) => onCreateComment(card.number, text) : undefined}
            isAlwaysOpen
            className="pl-3"
          />
        </div>
      ))}
      {cards.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-subtle">
          {t.board.emptyColumn}
        </p>
      ) : null}
    </section>
  );
}
