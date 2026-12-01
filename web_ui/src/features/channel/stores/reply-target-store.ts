// Holds the channel message the composer replies to, so a reply button on any message can set it.
import { useSyncExternalStore } from "react";

export interface ReplyTarget {
  channelId: string;
  id: string;
  speaker: string;
  text: string;
}

let target: ReplyTarget | null = null;
const listeners = new Set<() => void>();

export function getReplyTarget(): ReplyTarget | null {
  return target;
}

export function setReplyTarget(next: ReplyTarget | null): void {
  target = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useReplyTarget(): ReplyTarget | null {
  return useSyncExternalStore(subscribe, getReplyTarget, () => null);
}
