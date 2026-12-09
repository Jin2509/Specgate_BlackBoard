// Names the mascot tips and reads or writes which of them the person has already dismissed.
export const DISMISSED_TIPS_COOKIE = "specgate-dismissed-tips";
/** A year: a dismissed tip stays away until the person clears their cookies. */
export const DISMISSED_TIPS_MAX_AGE_S = 365 * 24 * 60 * 60;

export const MASCOT_TIP_IDS = [
  "personalChat",
  "privateHighlights",
  "agentHighlights",
  "channel",
  "boardOwner",
  "boardMember",
  "tasksOwner",
  "tasksMember",
  "briefOwner",
  "briefMember",
  "explore",
  "requests",
  "settingsOwner",
  "settingsMember",
] as const;

export type MascotTipId = (typeof MASCOT_TIP_IDS)[number];

const SEPARATOR = ".";

function isMascotTipId(candidate: string): candidate is MascotTipId {
  return (MASCOT_TIP_IDS as readonly string[]).includes(candidate);
}

export function toDismissedTipIds(cookieValue: string | undefined): ReadonlySet<MascotTipId> {
  if (!cookieValue) return new Set();
  return new Set(cookieValue.split(SEPARATOR).filter(isMascotTipId));
}

export function toDismissedTipsCookieValue(tipIds: Iterable<MascotTipId>): string {
  return [...new Set(tipIds)].join(SEPARATOR);
}
