"use client";
// Asks to join a shared workspace from Explore in a dialog, with a note for the owner.
import { LoaderCircle, SendHorizontal } from "lucide-react";
import { useState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import { format, t } from "@/lib/i18n";
import type { ExploreCard } from "@/types/join";

import { createJoinRequest } from "../api/join-actions";

const MESSAGE_MAX_LENGTH = 500;

export function JoinRequestForm({ target, onClose }: { target: ExploreCard; onClose: () => void }) {
  const isPending = target.relation === "pending";
  // Prefilled like a chat app's friend request: the owner gets a polite note even when the user changes nothing.
  const [message, setMessage] = useState(
    isPending ? "" : format(t.join.defaultMessage, { owner: target.ownerName, name: target.name }),
  );

  return (
    <Dialog open onOpenChange={(isOpen) => (isOpen ? null : onClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{format(t.join.askToJoin, { name: target.name })}</DialogTitle>
          <DialogDescription>{format(t.join.ownerLine, { name: target.ownerName })}</DialogDescription>
        </DialogHeader>
        <form action={createJoinRequest} className="grid gap-3">
          <input type="hidden" name="workspaceId" value={target.id} />
          <div className="grid gap-1.5">
            <Label htmlFor="join-message" className="text-[0.8125rem] font-semibold text-muted-foreground">
              {t.join.messageLabel}
            </Label>
            <Textarea
              id="join-message"
              name="message"
              rows={3}
              maxLength={MESSAGE_MAX_LENGTH}
              value={message}
              placeholder={t.join.messagePlaceholder}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          <p className="text-xs leading-relaxed text-subtle">{t.join.requestHint}</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              {t.common.cancel}
            </Button>
            <SubmitButton label={isPending ? t.join.updateMessage : t.join.sendRequest} />
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SubmitButton({ label }: { label: string }) {
  const { pending: isPending } = useFormStatus();
  return (
    <Button type="submit" disabled={isPending}>
      {isPending ? <LoaderCircle className="animate-spin" /> : <SendHorizontal />} {label}
    </Button>
  );
}
