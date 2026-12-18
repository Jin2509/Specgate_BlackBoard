"use client";
// Opens one idea as a post: its words and discussion on one side, the verdict and its history on the other.
import { useEffect } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import { format, t } from "@/lib/i18n";
import type { BoardCard } from "@/types/board";
import type { Profile } from "@/types/profile";
import { cn } from "@/utils/cn";
import { IDEA_HEADING_CLASS_NAME, IDEA_STATUS_META } from "@/utils/status-meta";

import { IdeaHistory } from "./IdeaHistory";
import { IdeaThread } from "./IdeaThread";
import { VerdictPanel } from "./VerdictPanel";
import { createIdeaComment, deleteIdeaComment, markIdeaRead, updateIdeaComment } from "../api/board-actions";

export function IdeaPostDialog({
  workspaceId,
  card,
  isOwner,
  viewerId,
  people,
  onClose,
}: {
  workspaceId: string;
  card: BoardCard;
  isOwner: boolean;
  viewerId: string;
  /** Current members, for the avatars of the discussion. */
  people: Profile[];
  onClose: () => void;
}) {
  const { number, hasUnread } = card;
  const newestCommentId = card.comments?.at(-1)?.id;
  // A member has nothing to do with an open idea but talk about it, so the discussion takes the whole window.
  const hasVerdictColumn = isOwner || card.status !== "discussing";
  const history = <IdeaHistory reopenings={card.reopenings ?? []} />;

  useEffect(() => {
    if (hasUnread) void markIdeaRead(workspaceId, number);
  }, [workspaceId, number, hasUnread, newestCommentId]);

  return (
    <Dialog
      open
      onOpenChange={(isShown) => {
        if (!isShown) onClose();
      }}
    >
      <DialogContent
        className={cn(
          "flex h-[88vh] flex-col gap-0 overflow-hidden p-0 sm:h-[min(40rem,88vh)] sm:flex-row",
          hasVerdictColumn ? "sm:max-w-4xl" : "sm:max-w-2xl",
        )}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogDescription className="sr-only">{t.board.postDescription}</DialogDescription>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <IdeaThread
            comments={card.comments ?? []}
            people={people}
            viewerId={viewerId}
            isOwner={isOwner}
            isOpen={card.status === "discussing"}
            actions={{
              create: (text, parentId) => createIdeaComment({ workspaceId, number, text, parentId }),
              update: (commentId, text) => updateIdeaComment({ workspaceId, number, commentId, text }),
              remove: (commentId) => deleteIdeaComment(workspaceId, number, commentId),
            }}
            header={<PostHeader card={card} />}
            intro={hasVerdictColumn ? null : history}
          />
        </div>

        {hasVerdictColumn ? (
          <aside
            aria-label={t.board.verdictLabel}
            className="grid max-h-[45%] shrink-0 scrollbar-thin content-start gap-5 overflow-y-auto border-t border-border bg-card/60 p-4 sm:max-h-none sm:w-60 sm:border-t-0 sm:border-l sm:pt-12 md:w-72"
          >
            <VerdictPanel workspaceId={workspaceId} card={card} isOwner={isOwner} />
            {history}
          </aside>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PostHeader({ card }: { card: BoardCard }) {
  return (
    <header className="grid gap-2 border-b border-border pb-4">
      <div className="flex items-center gap-2 pr-8">
        <DialogTitle className="text-sm font-semibold text-muted-foreground">
          {format(t.board.postTitle, { number: card.number })}
        </DialogTitle>
        {card.status ? (
          <span className={cn("rounded-md border px-1.5 py-0.5 text-xs font-medium", IDEA_HEADING_CLASS_NAME[card.status])}>
            {IDEA_STATUS_META[card.status].label}
          </span>
        ) : null}
      </div>
      {card.parts?.length ? (
        <ul className="grid gap-2 text-base leading-relaxed">
          {card.parts.map((part, index) => (
            <li key={index} className="break-words">
              <span className="font-semibold text-muted-foreground">{part.speaker}: </span>
              {part.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-lg leading-relaxed font-medium break-words whitespace-pre-line">{card.body}</p>
      )}
      <p className="text-xs text-subtle">
        {card.authorName}, {card.atLabel}
      </p>
    </header>
  );
}
