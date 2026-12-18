// Renders one status column of the idea board; decided ideas show the work that carries them out.
import { useState, type DragEvent } from "react";

import { format, t } from "@/lib/i18n";
import type { BoardCard, IdeaStatus } from "@/types/board";
import { cn } from "@/utils/cn";
import { IDEA_HEADING_CLASS_NAME, IDEA_STATUS_META } from "@/utils/status-meta";

import { BoardItemCard } from "./BoardItemCard";
import { IdeaWork } from "./IdeaWork";

/** A private drag type, so dropped text or files are never taken for an idea. */
const IDEA_DRAG_TYPE = "application/x-specgate-idea";

export function BoardColumn({
  status,
  cards,
  tasksHref,
  isOwner,
  onSelect,
  onCreateTask,
  onDropIdea,
}: {
  status: IdeaStatus;
  cards: BoardCard[];
  tasksHref: string;
  isOwner: boolean;
  /** Open the post of an idea. */
  onSelect: (number: number) => void;
  /** Owner only: add a task that carries out a decided idea. */
  onCreateTask?: (card: BoardCard) => void;
  /** Owner only: a card was dropped here; also makes the cards draggable. */
  onDropIdea?: (number: number) => void;
}) {
  const [isTargeted, setIsTargeted] = useState(false);

  function handleDragOver(event: DragEvent) {
    if (!onDropIdea || !event.dataTransfer.types.includes(IDEA_DRAG_TYPE)) return;
    event.preventDefault();
    setIsTargeted(true);
  }

  function handleDrop(event: DragEvent) {
    setIsTargeted(false);
    const number = Number(event.dataTransfer.getData(IDEA_DRAG_TYPE));
    if (!onDropIdea || !number) return;
    event.preventDefault();
    onDropIdea(number);
  }

  return (
    <section
      aria-label={format(t.board.columnLabel, { status: IDEA_STATUS_META[status].label })}
      className={cn("flex min-w-0 flex-col gap-2 rounded-lg", isTargeted && "outline-2 outline-offset-4 outline-primary")}
      onDragOver={handleDragOver}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsTargeted(false);
      }}
      onDrop={handleDrop}
    >
      <h2
        className={cn("flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold", IDEA_HEADING_CLASS_NAME[status])}
      >
        {IDEA_STATUS_META[status].label} ({cards.length})
      </h2>
      {status === "discussing" && !isOwner && cards.length > 0 ? (
        <p className="px-1 text-xs text-subtle">{t.board.waitingOwner}</p>
      ) : null}
      {cards.map((card) => (
        <div
          key={card.id}
          draggable={onDropIdea !== undefined}
          onDragStart={(event) => event.dataTransfer.setData(IDEA_DRAG_TYPE, String(card.number))}
          className={cn(onDropIdea && "cursor-grab active:cursor-grabbing")}
        >
          <BoardItemCard
            card={card}
            onClick={() => onSelect(card.number)}
            footer={
              status === "decided" ? (
                <IdeaWork card={card} tasksHref={tasksHref} onCreateTask={onCreateTask ? () => onCreateTask(card) : undefined} />
              ) : null
            }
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
