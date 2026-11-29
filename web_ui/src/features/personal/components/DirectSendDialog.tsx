"use client";
// Sends a passage selected in the chat straight to a team channel; the highlight behind the send is not kept.
import { useEffect, useRef, useState } from "react";

import { t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { PrivateHighlight } from "@/types/conversation";

import { SendHighlightsDialog } from "./SendHighlightsDialog";
import { deletePrivateHighlight, listHighlightSendTargets } from "../api/private-highlight-actions";
import type { PrivateHighlightItem, SendTarget } from "../utils/private-highlight-item";

function toItem(highlight: PrivateHighlight): PrivateHighlightItem {
  return { ...highlight, createdAtLabel: "", sends: [] };
}

export function DirectSendDialog({ highlight, onDone }: { highlight: PrivateHighlight; onDone: () => void }) {
  const [targets, setTargets] = useState<SendTarget[] | null>(null);
  const isFinished = useRef(false);

  useEffect(() => {
    let isCurrent = true;
    void listHighlightSendTargets().then(async (outcome) => {
      if (!isCurrent) return;
      if (outcome.ok && outcome.value.length > 0) return setTargets(outcome.value);
      showErrorToast(outcome.ok ? t.personal.noSendTargets : outcome.error);
      await deletePrivateHighlight(highlight.id);
      onDone();
    });
    return () => {
      isCurrent = false;
    };
  }, [highlight.id, onDone]);

  async function finish() {
    if (isFinished.current) return;
    isFinished.current = true;
    // The card in the channel is a copy, so the temporary highlight can go once the dialog closes.
    const outcome = await deletePrivateHighlight(highlight.id);
    if (!outcome.ok) showErrorToast(outcome.error);
    onDone();
  }

  return (
    <SendHighlightsDialog
      items={targets ? [toItem(highlight)] : null}
      targets={targets ?? []}
      onClose={() => void finish()}
      onSent={() => void finish()}
    />
  );
}
