"use client";
// Shows where an idea stands and lets the owner decide, reject or reopen it in place, without a second window.
import { Check, X } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { BoardCard, Decision } from "@/types/board";
import { cn } from "@/utils/cn";
import { IDEA_HEADING_CLASS_NAME, IDEA_STATUS_META } from "@/utils/status-meta";

import { ReopenForm } from "./ReopenForm";
import { updateIdeaDecision } from "../api/board-actions";

export function VerdictPanel({ workspaceId, card, isOwner }: { workspaceId: string; card: BoardCard; isOwner: boolean }) {
  if (card.status === "discussing") {
    if (!isOwner) return null;
    return <DecisionForm workspaceId={workspaceId} number={card.number} />;
  }
  if (!card.status) return null;

  const meta = IDEA_STATUS_META[card.status];
  const decided = format(t.board.decidedFooter, {
    name: card.deciderName ?? "",
    verb: meta.verb,
    time: card.decidedAtLabel ?? "",
  }).replace(/, $/, "");

  return (
    <div className="grid gap-3">
      <div className={cn("grid gap-1.5 rounded-lg border px-3 py-2.5", IDEA_HEADING_CLASS_NAME[card.status])}>
        <p className="font-bold">{meta.label}</p>
        {card.reason ? <p className="leading-relaxed break-words text-foreground">{card.reason}</p> : null}
        <p className="text-xs text-muted-foreground">{decided}</p>
      </div>
      {isOwner ? <ReopenForm workspaceId={workspaceId} card={card} /> : null}
    </div>
  );
}

function DecisionForm({ workspaceId, number }: { workspaceId: string; number: number }) {
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();
  const isBlocked = isPending || !reason.trim();

  function decide(decision: Decision) {
    startTransition(async () => {
      const outcome = await updateIdeaDecision({ workspaceId, number, decision, reason: reason.trim() });
      if (!outcome.ok) showErrorToast(outcome.error);
    });
  }

  return (
    <div className="grid gap-2">
      <Label htmlFor="verdict-reason" className="text-sm font-semibold">
        {t.board.verdictReason}
      </Label>
      <Textarea
        id="verdict-reason"
        rows={3}
        maxLength={2000}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder={t.board.reasonPlaceholder}
        aria-describedby="verdict-hint"
      />
      <p id="verdict-hint" className="text-xs leading-relaxed text-subtle">
        {t.board.verdictHint}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          className="border-decided-line text-decided hover:bg-decided-soft hover:text-decided"
          disabled={isBlocked}
          onClick={() => decide("decided")}
        >
          <Check /> {t.board.decide}
        </Button>
        <Button
          variant="outline"
          className="border-rejected-line text-rejected hover:bg-rejected-soft hover:text-rejected"
          disabled={isBlocked}
          onClick={() => decide("rejected")}
        >
          <X /> {t.board.reject}
        </Button>
      </div>
    </div>
  );
}
