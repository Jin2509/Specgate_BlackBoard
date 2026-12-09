"use client";
// Opens the decision writer for the messages the owner chose to rewrite as a decided idea.
import { DecisionComposeDialog } from "@/features/board";

import { setDecisionDraft, useDecisionDraft } from "../stores/decision-draft-store";

export function ChannelDecisionWriter({ workspaceId }: { workspaceId: string }) {
  const sources = useDecisionDraft();
  if (!sources) return null;
  return (
    <DecisionComposeDialog
      key={sources.map((source) => source.messageId).join(",")}
      workspaceId={workspaceId}
      sources={sources}
      onOpenChange={(isOpen) => (isOpen ? null : setDecisionDraft(null))}
    />
  );
}
