// Renders a mascot tip on the server, leaving it out once the person has dismissed it, so it never flashes on load.
import { cookies } from "next/headers";

import { MascotTipCard } from "@/components/MascotTipCard";
import { DISMISSED_TIPS_COOKIE, toDismissedTipIds, type MascotTipId } from "@/utils/dismissed-tips";

/** Pass `id` for a tip the person may dismiss; leave it out for guidance that must stay, such as a missing key. */
export async function MascotTip({ id, text, className }: { id?: MascotTipId; text: string; className?: string }) {
  if (id) {
    const dismissed = toDismissedTipIds((await cookies()).get(DISMISSED_TIPS_COOKIE)?.value);
    if (dismissed.has(id)) return null;
  }
  return <MascotTipCard id={id ?? null} text={text} isDismissible={id !== undefined} className={className} />;
}
