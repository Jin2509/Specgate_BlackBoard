"use client";
// Keeps a text draft in browser storage, per signed-in person, so it survives a reload or a lost connection.
import { useCallback, useContext, useSyncExternalStore } from "react";

import { DraftOwnerContext } from "@/components/DraftOwnerProvider";

const STORAGE_PREFIX = "sg:draft:";

/** Drafts of a person whose id is not known yet: kept for this page only, never in storage. */
const memoryDrafts = new Map<string, string>();
const listeners = new Set<() => void>();

function notifyDraftChange(): void {
  for (const listener of listeners) listener();
}

function subscribeToDrafts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function toServerDraft(): string {
  return "";
}

function readDraft(storageKey: string): string {
  try {
    return window.localStorage.getItem(storageKey) ?? "";
  } catch {
    // Storage can be blocked (private window); the draft then simply starts empty.
    return "";
  }
}

function writeDraft(storageKey: string, text: string): void {
  try {
    if (text) window.localStorage.setItem(storageKey, text);
    else window.localStorage.removeItem(storageKey);
  } catch {
    // Storage can be blocked (private window); the draft then lives only in memory.
  }
}

/** Remove every draft kept in this browser, whoever typed it; called on sign-out. */
export function clearAllDrafts(): void {
  try {
    const keys = Array.from({ length: window.localStorage.length }, (_, index) => window.localStorage.key(index));
    for (const key of keys) if (key?.startsWith(STORAGE_PREFIX)) window.localStorage.removeItem(key);
  } catch {
    // Storage can be blocked (private window); there is then nothing kept to remove.
  }
  memoryDrafts.clear();
  notifyDraftChange();
}

export function useDraft(key: string): [string, (text: string) => void] {
  const ownerId = useContext(DraftOwnerContext);
  // Without a known owner the draft stays in memory only: it must never be read by another account.
  const storageKey = ownerId ? `${STORAGE_PREFIX}${ownerId}:${key}` : null;
  // The server has no browser storage, so it renders an empty draft and the stored one appears after hydration.
  const draft = useSyncExternalStore(
    subscribeToDrafts,
    () => (storageKey ? readDraft(storageKey) : (memoryDrafts.get(key) ?? "")),
    toServerDraft,
  );
  const updateDraft = useCallback(
    (text: string) => {
      if (storageKey) writeDraft(storageKey, text);
      else memoryDrafts.set(key, text);
      notifyDraftChange();
    },
    [key, storageKey],
  );
  return [draft, updateDraft];
}
