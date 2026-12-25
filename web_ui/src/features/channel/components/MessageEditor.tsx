"use client";
// Rewrites the viewer's own message in place: Enter saves, Shift+Enter starts a new line, Escape gives up.
import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { Message } from "@/types/message";
import { isImeComposing } from "@/utils/ime-composition";

import { updateMessage } from "../api/channel-actions";

export function MessageEditor({ message, onClose }: { message: Message; onClose: () => void }) {
  const [text, setText] = useState(message.text);
  const [isPending, startTransition] = useTransition();
  const canSave = Boolean(text.trim() || message.cards?.length);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const input = inputRef.current;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
    // The last message's buttons would otherwise open behind the composer; jsdom has no scrollIntoView.
    containerRef.current?.scrollIntoView?.({ block: "nearest" });
  }, []);

  function save() {
    if (!canSave || isPending) return;
    if (text.trim() === message.text) return onClose();
    startTransition(async () => {
      const outcome = await updateMessage(message, text);
      if (!outcome.ok) return showErrorToast(outcome.error);
      onClose();
    });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // The Enter or Escape that ends a Telex or VNI word belongs to the input method.
    if (isImeComposing(event.nativeEvent)) return;
    if (event.key === "Escape") return onClose();
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    save();
  }

  return (
    <div ref={containerRef} className="mt-1 scroll-mb-4" data-no-select>
      <Textarea
        ref={inputRef}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        aria-label={t.channel.editMessageLabel}
        className="max-h-64 min-h-11"
      />
      <div className="mt-1 flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={!canSave || isPending} onClick={save}>
          {t.common.save}
        </Button>
        <Button size="sm" variant="secondary" onClick={onClose}>
          {t.common.cancel}
        </Button>
        <span className="text-xs text-subtle">{t.channel.editHint}</span>
      </div>
    </div>
  );
}
