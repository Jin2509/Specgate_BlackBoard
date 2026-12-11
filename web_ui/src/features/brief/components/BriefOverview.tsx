// Lists the parts of the summary as jump links with their counts, plus when it was last updated from the board.
import { t } from "@/lib/i18n";
import { cn } from "@/utils/cn";

import { PART_FILL_CLASS_NAME, type BriefPart } from "../utils/brief-parts";

const LINK_CLASS_NAME =
  "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[0.8125rem] text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function BriefOverview({ parts, meta }: { parts: BriefPart[]; meta: string }) {
  return (
    <div className="grid gap-4 rounded-xl border border-border bg-card p-4">
      <nav aria-label={t.brief.overview}>
        <p className="mb-1.5 px-2.5 text-[0.6875rem] font-semibold tracking-wider text-subtle uppercase">{t.brief.contents}</p>
        <ul className="grid gap-0.5">
          {parts.map((part) => (
            <li key={part.id}>
              <a href={`#${part.id}`} className={LINK_CLASS_NAME}>
                <span aria-hidden className={cn("h-3.5 w-1 shrink-0 rounded-full", PART_FILL_CLASS_NAME[part.tone])} />
                <span className="min-w-0 flex-1 truncate">{part.title}</span>
                <span className="tabular text-xs font-semibold text-foreground">{part.rows.length}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="grid gap-2.5 border-t border-border pt-4">
        <p className="text-xs leading-relaxed text-subtle">{meta}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">{t.brief.liveHint}</p>
      </div>
    </div>
  );
}
