// Draws one stacked bar of how the board's ideas split into decided, discussing and rejected, green for decided and red for rejected.
import { format, t } from "@/lib/i18n";
import { cn } from "@/utils/cn";

import { PART_FILL_CLASS_NAME, type StatusShare } from "../utils/brief-parts";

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
            <span
              key={share.id}
              className={cn("h-full", PART_FILL_CLASS_NAME[share.tone])}
              style={{ width: `${share.percent}%` }}
            />
          ))}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1">
        {shares.map((share) => (
          <li key={share.id} className="flex items-center gap-2 text-xs text-muted-foreground">
            <span aria-hidden className={cn("size-2 rounded-full", PART_FILL_CLASS_NAME[share.tone])} />
            {share.title}
            <span className="tabular font-semibold text-foreground">{share.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
