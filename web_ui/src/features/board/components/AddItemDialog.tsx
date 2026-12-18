"use client";
// Adds an idea or a note to the board, like /idea and /note in a channel; an idea is confirmed first.
import { Lightbulb, LoaderCircle, StickyNote } from "lucide-react";
import { useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { FormAlert } from "@/components/FormAlert";
import { SegmentedControl, type SegmentOption } from "@/components/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { t } from "@/lib/i18n";
import type { BoardItemKind } from "@/types/board";

import { createBoardItem } from "../api/board-actions";

const KIND_OPTIONS: Array<SegmentOption<BoardItemKind>> = [
  {
    value: "idea",
    label: (
      <>
        <Lightbulb className="size-3.5" /> {t.board.kindIdea}
      </>
    ),
  },
  {
    value: "note",
    label: (
      <>
        <StickyNote className="size-3.5" /> {t.board.kindNote}
      </>
    ),
  },
];

export function AddItemDialog({
  workspaceId,
  isOpen,
  onOpenChange,
  onAdd,
}: {
  workspaceId: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onAdd: () => void;
}) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [kind, setKind] = useState<BoardItemKind>("idea");
  const [body, setBody] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isConfirming, setIsConfirming] = useState(false);

  function handleSubmit() {
    startTransition(async () => {
      setErrorMessage(null);
      const outcome = await createBoardItem({ workspaceId, kind, body });
      if (!outcome.ok) return setErrorMessage(outcome.error);
      setBody("");
      onAdd();
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-125">
        <DialogHeader>
          <DialogTitle>{t.board.addTitle}</DialogTitle>
          <DialogDescription>{t.board.addDescription}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label>{t.board.kind}</Label>
          <SegmentedControl
            aria-label={t.board.kindLabel}
            value={kind}
            onChange={setKind}
            options={KIND_OPTIONS}
            className="grid grid-cols-2 gap-1 p-1"
            itemClassName="flex items-center justify-center gap-1.5 py-1.5 text-sm"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="board-item-body">{t.board.content}</Label>
          <Textarea
            id="board-item-body"
            rows={3}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={t.board.contentPlaceholder}
          />
        </div>
        <FormAlert message={errorMessage} />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button disabled={isPending || !body.trim()} onClick={() => (kind === "idea" ? setIsConfirming(true) : handleSubmit())}>
            {isPending ? <LoaderCircle className="animate-spin" /> : null} {t.board.add}
          </Button>
        </DialogFooter>
        <ConfirmDialog
          isOpen={isConfirming}
          onOpenChange={setIsConfirming}
          title={t.board.confirmAddTitle}
          description={t.board.confirmAddDescription}
          confirmLabel={t.board.confirmAdd}
          confirmVariant="default"
          onConfirm={() => {
            setIsConfirming(false);
            handleSubmit();
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
