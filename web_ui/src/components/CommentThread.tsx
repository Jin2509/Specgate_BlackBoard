"use client";
// Lists the notes under an idea or a subtask and, when allowed, lets a member add one.
import { useState, useTransition, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Textarea";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { CommentView } from "@/types/comment";
import { cn } from "@/utils/cn";

const BODY_MAX_LENGTH = 1000;

export function CommentThread({
  target,
  comments,
  onCreate,
  isAlwaysOpen = false,
  className,
}: {
  /** What the notes are about, in the viewer's words, to name the group. */
  target: string;
  comments: CommentView[];
  /** Absent when notes can no longer be added; those written stay. */
  onCreate?: (text: string) => Promise<{ ok: boolean; error?: string }>;
  /** Show the input at once, so typing needs no extra click; Enter sends. */
  isAlwaysOpen?: boolean;
  className?: string;
}) {
  const [isWriting, setIsWriting] = useState(false);
  const [draft, setDraft] = useState("");
  const [isPending, startTransition] = useTransition();
  if (comments.length === 0 && !onCreate) return null;

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter while an input method is composing (Vietnamese Telex) picks the word and must not send.
    if (!isAlwaysOpen || event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!onCreate || isPending || !draft.trim()) return;
    startTransition(async () => {
      const outcome = await onCreate(draft);
      if (!outcome.ok) return showErrorToast(outcome.error ?? t.comments.failed);
      setDraft("");
      setIsWriting(false);
    });
  }

  return (
    <div role="group" aria-label={format(t.comments.label, { target })} className={cn("grid gap-1.5 text-xs", className)}>
      {comments.length > 0 ? (
        <>
          <p className="font-semibold text-muted-foreground">{format(t.comments.title, { count: comments.length })}</p>
          <ul className="grid gap-1.5">
            {comments.map((comment) => (
              <li key={comment.id} className="rounded-md border-l-2 border-primary bg-muted/60 px-2.5 py-1.5">
                <p className="leading-relaxed break-words whitespace-pre-line text-foreground">{comment.text}</p>
                <p className="mt-0.5 text-[0.6875rem] text-subtle">
                  {comment.authorName} · {comment.atLabel}
                </p>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {onCreate && (isAlwaysOpen || isWriting) ? (
        <form onSubmit={handleSubmit} className="grid gap-1.5">
          <Textarea
            autoFocus={!isAlwaysOpen}
            onKeyDown={handleKeyDown}
            className={cn(isAlwaysOpen && "min-h-9")}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={BODY_MAX_LENGTH}
            aria-label={t.comments.placeholder}
            placeholder={t.comments.placeholder}
          />
          <div className="flex gap-1.5">
            <Button type="submit" size="sm" disabled={isPending || !draft.trim()}>
              {t.comments.save}
            </Button>
            {isAlwaysOpen ? null : (
              <Button type="button" size="sm" variant="ghost" onClick={() => setIsWriting(false)}>
                {t.common.cancel}
              </Button>
            )}
          </div>
        </form>
      ) : null}
      {onCreate && !isAlwaysOpen && !isWriting ? (
        <Button type="button" size="sm" variant="outline" className="justify-self-start" onClick={() => setIsWriting(true)}>
          {t.comments.add}
        </Button>
      ) : null}
    </div>
  );
}
