// Keeps the error messages whose toast timed out so the corner mascot can show them until the person reads them.
export interface MascotNotice {
  id: number;
  text: string;
}

const KEPT_NOTICE_MAX = 5;
const NO_NOTICES: readonly MascotNotice[] = [];

let notices: readonly MascotNotice[] = NO_NOTICES;
let nextNoticeId = 1;
const listeners = new Set<() => void>();

function publish(next: readonly MascotNotice[]): void {
  notices = next;
  for (const listener of listeners) listener();
}

/** Hand a message to the mascot; the same text already kept is moved to the newest place instead of repeating. */
export function createMascotNotice(text: string): void {
  if (!text) return;
  const others = notices.filter((notice) => notice.text !== text);
  publish([...others, { id: nextNoticeId++, text }].slice(-KEPT_NOTICE_MAX));
}

export function deleteMascotNotice(id: number): void {
  publish(notices.filter((notice) => notice.id !== id));
}

export function deleteMascotNotices(): void {
  publish(NO_NOTICES);
}

export function subscribeMascotNotices(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function listMascotNotices(): readonly MascotNotice[] {
  return notices;
}

export function listServerMascotNotices(): readonly MascotNotice[] {
  return NO_NOTICES;
}
