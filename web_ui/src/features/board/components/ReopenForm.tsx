"use client";
// Lets the owner put a closed idea back into discussion with a required reason.
import { RotateCcw } from "lucide-react";
import { useState, useTransition, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { BoardCard } from "@/types/board";

import { reopenIdea } from "../api/board-actions";

export function ReopenForm({ workspaceId, card }: { workspaceId: string; card: BoardCard }) {
  const [isWriting, setIsWriting] = useState(false);
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();
  const unfinished = (card.tasks ?? []).filter((task) => task.status !== "done");

  if (unfinished.length > 0) {
    const tasks = unfinished.map((task) => `#${task.number}`).join(", ");
    return <p className="text-xs text-subtle">{format(t.board.reopenBlocked, { tasks })}</p>;
  }
  if (!isWriting) {
    return (
      <Button variant="secondary" size="sm" className="justify-self-start" onClick={() => setIsWriting(true)}>
        <RotateCcw /> {t.board.reopen}
      </Button>
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isPending || !reason.trim()) return;
    startTransition(async () => {
      const outcome = await reopenIdea(workspaceId, card.number, reason.trim());
      if (!outcome.ok) showErrorToast(outcome.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-1.5">
      <Label htmlFor="reopen-reason">{t.board.reopenReason}</Label>
      <Textarea
        id="reopen-reason"
        autoFocus
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        maxLength={2000}
        placeholder={t.board.reopenReasonPlaceholder}
      />
      <div className="flex gap-1.5">
        <Button type="submit" size="sm" disabled={isPending || !reason.trim()}>
          {t.board.reopenConfirm}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setIsWriting(false)}>
          {t.common.cancel}
        </Button>
      </div>
    </form>
  );
}
