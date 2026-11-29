"use client";
// Floats over a selected passage of the chat to save it as a private highlight, or to send it straight to a team.
import { Highlighter, LoaderCircle, Send, StickyNote } from "lucide-react";
import { useState } from "react";

import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { HighlightColor } from "@/types/conversation";
import { cn } from "@/utils/cn";
import { HIGHLIGHT_COLORS } from "@/utils/highlight-colors";

const NOTE_MAX_LENGTH = 500;

export interface SelectionTip {
  turnId: string;
  text: string;
  top: number;
  left: number;
}

export function ChatSelectionBar({
  tip,
  onSave,
  onSend,
  onCancel,
}: {
  tip: SelectionTip;
  /** Resolve to an error message, or null once saved. */
  onSave: (color: HighlightColor, note?: string) => Promise<string | null>;
  /** Resolve to an error message, or null once the send dialog opens. */
  onSend: () => Promise<string | null>;
  onCancel: () => void;
}) {
  const [color, setColor] = useState<HighlightColor>("yellow");
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busyAction, setBusyAction] = useState<"save" | "send" | null>(null);

  async function run(action: "save" | "send") {
    setBusyAction(action);
    const failureMessage = action === "save" ? await onSave(color, note.trim() || undefined) : await onSend();
    setBusyAction(null);
    if (failureMessage) showErrorToast(failureMessage);
  }

  return (
    <div
      style={{ top: tip.top, left: tip.left }}
      onMouseDown={(event) => {
        if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
      }}
      onMouseUp={(event) => event.stopPropagation()}
      className="absolute z-10 w-[20rem] rounded-lg bg-card p-2 shadow-float"
      role="toolbar"
      aria-label={t.personal.savePrivateToolbar}
    >
      <div className="flex items-center gap-1.5">
        <Highlighter className="size-4 text-subtle" />
        {HIGHLIGHT_COLORS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-label={format(t.personal.colorOption, { color: option.label })}
            aria-pressed={color === option.value}
            onClick={() => setColor(option.value)}
            style={{ backgroundColor: `var(--hl-${option.value}-solid)` }}
            className={cn(
              "size-5 rounded-full ring-offset-2 ring-offset-card focus-visible:outline-none",
              color === option.value ? "ring-2 ring-foreground" : "hover:ring-1 hover:ring-subtle",
            )}
          />
        ))}
        <button
          type="button"
          aria-label={t.personal.addNote}
          title={t.personal.addNote}
          onClick={() => setIsNoteOpen((isOpen) => !isOpen)}
          className={cn("ml-1 rounded p-1 text-subtle hover:bg-hover", isNoteOpen && "bg-hover text-foreground")}
        >
          <StickyNote className="size-4" />
        </button>
        <button type="button" onClick={onCancel} className="ml-auto rounded px-1 text-xs text-subtle hover:text-foreground">
          {t.common.cancel}
        </button>
      </div>
      {isNoteOpen ? (
        <input
          autoFocus
          value={note}
          maxLength={NOTE_MAX_LENGTH}
          onChange={(event) => setNote(event.target.value)}
          placeholder={t.personal.notePlaceholder}
          className="mt-2 h-8 w-full rounded-md border border-border bg-input px-2 text-[0.8125rem] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      ) : null}
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => void run("save")}
          title={t.personal.keepAsHighlightTitle}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-border text-[0.8125rem] font-medium text-foreground hover:bg-hover disabled:opacity-50"
        >
          {busyAction === "save" ? <LoaderCircle className="size-3.5 animate-spin" /> : <Highlighter className="size-3.5" />}
          {t.personal.keepAsHighlight}
        </button>
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => void run("send")}
          title={t.personal.sendToTeamNowTitle}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-primary text-[0.8125rem] font-medium text-primary-foreground disabled:opacity-50"
        >
          {busyAction === "send" ? <LoaderCircle className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
          {t.personal.sendToTeamNow}
        </button>
      </div>
    </div>
  );
}
