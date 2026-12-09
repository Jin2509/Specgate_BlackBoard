// Holds the messages the owner is rewriting into a decided idea, so any message or selection can open the writer.
import { useSyncExternalStore } from "react";

import type { DecisionSource } from "@/features/board";

let sources: DecisionSource[] | null = null;
const listeners = new Set<() => void>();

export function getDecisionDraft(): DecisionSource[] | null {
  return sources;
}

export function setDecisionDraft(next: DecisionSource[] | null): void {
  sources = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDecisionDraft(): DecisionSource[] | null {
  return useSyncExternalStore(subscribe, getDecisionDraft, () => null);
}
