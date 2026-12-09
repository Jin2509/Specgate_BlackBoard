// Renders one status column of the idea board; decided ideas show the work that carries them out.
import { SectionLabel } from "@/components/SectionLabel";
import { t } from "@/lib/i18n";
import type { BoardCard, IdeaStatus } from "@/types/board";
import { IDEA_STATUS_META } from "@/utils/status-meta";

import { BoardItemCard } from "./BoardItemCard";
import { IdeaWork } from "./IdeaWork";

export function BoardColumn({
  status,
  cards,
  tasksHref,
  onSelect,
  onCreateTask,
}: {
  status: IdeaStatus;
  cards: BoardCard[];
  tasksHref: string;
  /** Owner only: open the decision dialog of an idea still open. */
  onSelect?: (cardId: string) => void;
  /** Owner only: add a task that carries out a decided idea. */
  onCreateTask?: (card: BoardCard) => void;
}) {
  const isOpen = status === "proposed" || status === "discussing";
  const canDecide = isOpen && onSelect !== undefined;

  return (
    <section className="flex min-w-0 flex-col gap-2">
      <SectionLabel className="px-1">
        {IDEA_STATUS_META[status].label} ({cards.length})
      </SectionLabel>
      {isOpen && !canDecide && cards.length > 0 ? <p className="px-1 text-xs text-subtle">{t.board.waitingOwner}</p> : null}
      {cards.map((card) => (
        <BoardItemCard
          key={card.id}
          card={card}
          onClick={canDecide ? () => onSelect?.(card.id) : undefined}
          className={status === "decided" ? "border border-border" : undefined}
          footer={
            status === "decided" ? (
              <IdeaWork card={card} tasksHref={tasksHref} onCreateTask={onCreateTask ? () => onCreateTask(card) : undefined} />
            ) : null
          }
        />
      ))}
      {cards.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-subtle">
          {t.board.emptyColumn}
        </p>
      ) : null}
    </section>
  );
}
