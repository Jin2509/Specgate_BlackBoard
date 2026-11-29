// Computes the channel order after one channel is dropped onto another.

/** Move `movedId` to where `targetId` stands; unknown ids or a drop on itself leave the order unchanged. */
export function toMovedOrder(ids: readonly string[], movedId: string, targetId: string): string[] {
  const from = ids.indexOf(movedId);
  const to = ids.indexOf(targetId);
  if (from < 0 || to < 0 || from === to) return [...ids];
  const next = ids.filter((id) => id !== movedId);
  next.splice(to, 0, movedId);
  return next;
}
