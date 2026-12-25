"use client";
// Takes back the viewer's own message, or the file it posted, after a confirmation.
import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { Message } from "@/types/message";

import { deleteMessage } from "../api/channel-actions";

export function DeleteMessageButton({ message, className }: { message: Message; className: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const fileName = message.attachment?.type === "document" ? message.attachment.fileName : null;
  const label = fileName ? t.channel.deleteFile : t.channel.deleteMessage;

  function handleConfirm() {
    startTransition(async () => {
      const outcome = await deleteMessage(message);
      if (!outcome.ok) return showErrorToast(outcome.error);
      setIsOpen(false);
    });
  }

  return (
    <>
      <button type="button" aria-label={label} title={label} onClick={() => setIsOpen(true)} className={className}>
        <Trash2 className="size-4" />
      </button>
      <ConfirmDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={fileName ? format(t.channel.deleteFileTitle, { name: fileName }) : t.channel.deleteMessageTitle}
        description={fileName ? t.channel.deleteFileDescription : t.channel.deleteMessageDescription}
        confirmLabel={label}
        isPending={isPending}
        onConfirm={handleConfirm}
      />
    </>
  );
}
