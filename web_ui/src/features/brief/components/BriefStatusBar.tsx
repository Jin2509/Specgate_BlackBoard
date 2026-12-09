// Draws one stacked bar of how the board's ideas split into decided, discussing and rejected, in neutral shades.
import { format, t } from "@/lib/i18n";
import { cn } from "@/utils/cn";

import { BriefPartIcon } from "./BriefPartIcon";
import type { BriefPartTone, StatusShare } from "../utils/brief-parts";

/** Shades of the text colour, darkest for decided, so the bar reads without telling parts apart by hue. */
const SHADE_BY_TONE: Record<BriefPartTone, string> = {
  decided: "bg-foreground/75",
  discussing: "bg-foreground/40",
  rejected: "bg-foreground/15",
  neutral: "bg-foreground/15",
};

export function BriefStatusBar({ shares }: { shares: StatusShare[] }) {
  const ideaCount = shares.reduce((sum, share) => sum + share.count, 0);
  const description = shares.map((share) => `${share.title} ${share.count}`).join(", ");

  return (
    <div className="grid gap-2.5">
      <p className="text-[0.8125rem] font-medium text-foreground">{format(t.brief.ideaCount, { count: ideaCount })}</p>
      <div
        role="img"
        aria-label={`${t.brief.progressLabel}: ${description}`}
        className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-muted"
      >
        {shares
          .filter((share) => share.percent > 0)
          .map((share) => (
            <span key={share.id} className={cn("h-full", SHADE_BY_TONE[share.tone])} style={{ width: `${share.percent}%` }} />
          ))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {shares.map((share) => (
          <li key={share.id} className="flex items-center gap-2 text-xs text-muted-foreground">
            <span aria-hidden className={cn("size-2 rounded-full", SHADE_BY_TONE[share.tone])} />
            <BriefPartIcon tone={share.tone} className="size-3.5" />
            {share.title}
            <span className="tabular font-semibold text-foreground">{share.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
