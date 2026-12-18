"use client";
// Writes or rewrites one idea comment: Enter sends, Shift and Enter start a new line.
import { SendHorizontal } from "lucide-react";
import { useState, useTransition, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";

const BODY_MAX_LENGTH = 1000;

export function CommentForm({
  placeholder,
  submitLabel,
  initialText = "",
  isAutoFocused = false,
  isComposer = false,
  onSubmit,
  onDone,
  onCancel,
}: {
  placeholder: string;
  submitLabel: string;
  initialText?: string;
  isAutoFocused?: boolean;
  /** One row with a send icon, for the box pinned under a discussion. */
  isComposer?: boolean;
  onSubmit: (text: string) => Promise<{ ok: boolean; error?: string }>;
  /** Called once the text is saved. */
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const [draft, setDraft] = useState(initialText);
  const [isPending, startTransition] = useTransition();

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter while an input method is composing (Vietnamese Telex) picks the word and must not send.
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isPending || !draft.trim()) return;
    startTransition(async () => {
      const outcome = await onSubmit(draft);
      if (!outcome.ok) return showErrorToast(outcome.error ?? t.comments.failed);
      setDraft("");
      onDone?.();
    });
  }

  if (isComposer) {
    return (
      <form onSubmit={handleSubmit} className="flex items-end gap-2">
        <Textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={BODY_MAX_LENGTH}
          aria-label={placeholder}
          placeholder={placeholder}
          className="max-h-32 min-h-10"
        />
        <Button type="submit" size="icon" className="size-10" aria-label={submitLabel} disabled={isPending || !draft.trim()}>
          <SendHorizontal />
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-1.5">
      <Textarea
        autoFocus={isAutoFocused}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={BODY_MAX_LENGTH}
        aria-label={placeholder}
        placeholder={placeholder}
        className="min-h-9"
      />
      <div className="flex gap-1.5">
        <Button type="submit" size="sm" disabled={isPending || !draft.trim()}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            {t.common.cancel}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
