"use client";
// Asks the owner why an idea dragged onto another column is moving, then records the move.
import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { BoardCard, IdeaStatus } from "@/types/board";
import { IDEA_STATUS_META } from "@/utils/status-meta";

import { BoardItemCard } from "./BoardItemCard";
import { moveIdea } from "../api/board-actions";

export function MoveIdeaDialog({
  workspaceId,
  card,
  target,
  onClose,
}: {
  workspaceId: string;
  card: BoardCard;
  target: IdeaStatus;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isPending || !reason.trim() || !card.status) return;
    const from = card.status;
    startTransition(async () => {
      const outcome = await moveIdea({ workspaceId, number: card.number, from, to: target, reason: reason.trim() });
      if (!outcome.ok) showErrorToast(outcome.error);
      onClose();
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(isShown) => {
        if (!isShown) onClose();
      }}
    >
      <DialogContent className="sm:max-w-125">
        <DialogHeader>
          <DialogTitle>{format(t.board.moveTitle, { number: card.number, status: IDEA_STATUS_META[target].label })}</DialogTitle>
          <DialogDescription>{t.board.moveDescription}</DialogDescription>
        </DialogHeader>
        <BoardItemCard card={{ ...card, commentCount: undefined, hasUnread: false }} isCompact />
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="move-reason">
              {t.board.reason} <span className="font-normal text-muted-foreground">{t.board.reasonRequired}</span>
            </Label>
            <Textarea
              id="move-reason"
              autoFocus
              rows={3}
              maxLength={2000}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={isPending || !reason.trim()}>
              {t.board.moveConfirm}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
