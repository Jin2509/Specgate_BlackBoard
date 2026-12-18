// Lists the decisions of an idea that were undone, each with why it went back into discussion.
import { format, t } from "@/lib/i18n";
import type { IdeaReopeningView } from "@/types/board";
import { IDEA_STATUS_META } from "@/utils/status-meta";

export function IdeaHistory({ reopenings }: { reopenings: IdeaReopeningView[] }) {
  if (reopenings.length === 0) return null;
  return (
    <section className="grid gap-1.5 text-xs" aria-label={t.board.history}>
      <h3 className="font-semibold text-muted-foreground">{t.board.history}</h3>
      <ul className="grid gap-1.5">
        {reopenings.map((entry) => (
          <li key={entry.at} className="border-l-2 border-border pl-2.5 leading-relaxed text-subtle">
            <p>
              {format(t.board.historyDecision, {
                name: entry.previousDeciderName ?? "",
                verb: IDEA_STATUS_META[entry.previousStatus].verb,
                reason: entry.previousReason ?? "",
              }).replace(/: $/, "")}
            </p>
            <p>{format(t.board.historyReopen, { name: entry.reopenerName, time: entry.atLabel, reason: entry.reason })}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
