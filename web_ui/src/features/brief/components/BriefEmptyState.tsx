// Explains that the summary is not available yet and previews its layout in faint blocks.
import { format, t } from "@/lib/i18n";

import { BriefPartIcon } from "./BriefPartIcon";

const PREVIEW_TONES = ["decided", "discussing", "rejected"] as const;
const PREVIEW_LINE_WIDTHS = ["w-4/5", "w-3/5"] as const;

export function BriefEmptyState({ workspaceName, isOwner }: { workspaceName: string; isOwner: boolean }) {
  return (
    <div className="mx-auto grid max-w-2xl gap-8 pt-6 @3xl:pt-12">
      <div aria-hidden className="grid gap-2.5 rounded-xl border border-border bg-card p-5 opacity-70">
        <span className="h-2.5 w-1/3 rounded-full bg-muted" />
        <span className="h-2 w-2/3 rounded-full bg-muted" />
        <div className="mt-2 grid grid-cols-3 gap-2.5">
          {PREVIEW_TONES.map((tone) => (
            <div key={tone} className="grid gap-2 rounded-lg border border-border p-3">
              <BriefPartIcon tone={tone} className="size-3.5 text-subtle" />
              {PREVIEW_LINE_WIDTHS.map((width) => (
                <span key={width} className={`h-1.5 rounded-full bg-muted ${width}`} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="text-center">
        <p className="text-[0.6875rem] font-semibold tracking-wider text-subtle uppercase">{t.brief.pageTitle}</p>
        <h2 className="mt-2 text-xl font-semibold text-foreground @3xl:text-2xl">
          {format(t.brief.emptyTitle, { name: workspaceName })}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          {isOwner ? t.brief.emptyOwner : t.brief.emptyMember}
        </p>
      </div>
    </div>
  );
}
