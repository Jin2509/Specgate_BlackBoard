// Maps idea statuses and highlight labels to their display label and tone.
import { t } from "@/lib/i18n";
import type { IdeaStatus } from "@/types/board";
import type { HighlightLabel } from "@/types/highlight";

import type { Tone } from "./tone";

/** Badges of idea statuses stay neutral; only the section headings are coloured. */
export const IDEA_STATUS_META: Record<IdeaStatus, { label: string; tone: Tone; verb: string }> = {
  proposed: { label: t.status.proposed, tone: "neutral", verb: t.status.verbProposed },
  discussing: { label: t.status.discussing, tone: "neutral", verb: t.status.verbProposed },
  decided: { label: t.status.decided, tone: "neutral", verb: t.status.verbDecided },
  rejected: { label: t.status.rejected, tone: "neutral", verb: t.status.verbRejected },
};

/** Heading band of each status: green once decided, red once rejected. */
export const IDEA_HEADING_CLASS_NAME: Record<IdeaStatus, string> = {
  proposed: "border-border bg-card text-foreground",
  discussing: "border-border bg-card text-foreground",
  decided: "border-decided-line bg-decided-soft text-decided",
  rejected: "border-rejected-line bg-rejected-soft text-rejected",
};

export const IDEA_COLUMNS: readonly IdeaStatus[] = ["proposed", "discussing", "decided", "rejected"];

export const HIGHLIGHT_LABEL_META: Record<HighlightLabel, { label: string }> = {
  important: { label: t.status.important },
  review: { label: t.status.review },
};
