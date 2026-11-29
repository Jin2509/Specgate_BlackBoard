// Shortens an unread count to what fits in a small badge.

const BADGE_COUNT_MAX = 99;

/** "7", or "99+" past the cap. */
export function toBadgeCount(count: number): string {
  return count > BADGE_COUNT_MAX ? `${BADGE_COUNT_MAX}+` : String(count);
}
