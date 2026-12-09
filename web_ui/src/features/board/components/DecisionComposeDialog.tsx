"use client";
// Lets the owner write a decided idea on the board, typed by hand or rewritten from members' messages.
import { LoaderCircle } from "lucide-react";
import { useState, useTransition } from "react";

import { FormAlert } from "@/components/FormAlert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { t } from "@/lib/i18n";
import { showSuccessToast } from "@/stores/toast-store";

import { createDecision } from "../api/board-actions";

const BODY_MAX_LENGTH = 4000;
const REASON_MAX_LENGTH = 2000;

/** A member's message the decision is rewritten from. */
export interface DecisionSource {
  messageId: string;
  speaker: string;
  text: string;
}

export function toDraftBody(sources: DecisionSource[]): string {
  return sources
    .map((source) => source.text.trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, BODY_MAX_LENGTH);
}

export function DecisionComposeDialog({
  workspaceId,
  sources,
  onOpenChange,
}: {
  workspaceId: string;
  /** Empty when the owner types the decision by hand. */
  sources: DecisionSource[];
  onOpenChange: (isOpen: boolean) => void;
}) {
  const [body, setBody] = useState(() => toDraftBody(sources));
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const hasSources = sources.length > 0;

  function handleSubmit() {
    if (!body.trim() || isPending) return;
    startTransition(async () => {
      setErrorMessage(null);
      const outcome = await createDecision({
        workspaceId,
        body: body.trim(),
        reason: reason.trim(),
        sourceMessageIds: [...new Set(sources.map((source) => source.messageId))],
      });
      if (!outcome.ok) return setErrorMessage(outcome.error);
      showSuccessToast(t.board.writeDecisionDone);
      onOpenChange(false);
    });
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{hasSources ? t.board.rewriteDecisionTitle : t.board.writeDecisionTitle}</DialogTitle>
          <DialogDescription>
            {hasSources ? t.board.rewriteDecisionDescription : t.board.writeDecisionDescription}
          </DialogDescription>
        </DialogHeader>

        {hasSources ? (
          <section aria-label={t.board.sourcesLabel} className="grid gap-2 rounded-lg border border-border bg-muted/40 p-3">
            <p className="text-xs font-semibold text-muted-foreground">{t.board.sourcesLabel}</p>
            <ul className="grid max-h-48 gap-2 overflow-y-auto">
              {sources.map((source, index) => (
                <li key={`${source.messageId}-${index}`} className="text-sm leading-relaxed">
                  <span className="font-medium text-foreground">{source.speaker}: </span>
                  <span className="text-muted-foreground">{source.text}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <div className="grid gap-1.5">
          <Label htmlFor="decision-body">{t.board.decisionBody}</Label>
          <Textarea
            id="decision-body"
            autoFocus
            rows={4}
            value={body}
            maxLength={BODY_MAX_LENGTH}
            onChange={(event) => setBody(event.target.value)}
            placeholder={t.board.decisionBodyPlaceholder}
          />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="decision-reason">
            {t.board.reason} <span className="font-normal text-muted-foreground">{t.board.reasonOptional}</span>
          </Label>
          <Textarea
            id="decision-reason"
            rows={2}
            value={reason}
            maxLength={REASON_MAX_LENGTH}
            onChange={(event) => setReason(event.target.value)}
            placeholder={t.board.reasonPlaceholder}
          />
        </div>

        <FormAlert message={errorMessage} />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button disabled={isPending || !body.trim()} onClick={handleSubmit}>
            {isPending ? <LoaderCircle className="animate-spin" /> : null} {t.board.writeDecisionSubmit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
