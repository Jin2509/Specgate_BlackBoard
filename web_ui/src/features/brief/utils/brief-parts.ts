// Splits a brief into its titled parts and shapes each idea's reason, people line and the status shares.
import { format, t } from "@/lib/i18n";
import type { Brief, BriefRow as BriefIdea } from "@/types/board";
import type { Tone } from "@/utils/tone";

export type BriefPartTone = Extract<Tone, "decided" | "discussing" | "rejected" | "neutral">;

export const PART_HEADING_CLASS_NAME: Record<BriefPartTone, string> = {
  decided: "border-decided-line bg-decided-soft text-decided",
  discussing: "border-border bg-card text-foreground",
  rejected: "border-rejected-line bg-rejected-soft text-rejected",
  neutral: "border-border bg-card text-foreground",
};

export const PART_FILL_CLASS_NAME: Record<BriefPartTone, string> = {
  decided: "bg-decided",
  discussing: "bg-foreground/40",
  rejected: "bg-rejected",
  neutral: "bg-foreground/15",
};

export interface BriefPart {
  id: string;
  title: string;
  tone: BriefPartTone;
  rows: BriefIdea[];
  emptyText: string;
}

export interface StatusShare {
  id: string;
  tone: BriefPartTone;
  title: string;
  count: number;
  percent: number;
}

export function toBriefParts(brief: Brief): BriefPart[] {
  return [
    { id: "brief-decided", title: t.brief.decided, tone: "decided", rows: brief.decided, emptyText: t.brief.noneDecided },
    {
      id: "brief-discussing",
      title: t.brief.discussing,
      tone: "discussing",
      rows: brief.discussing,
      emptyText: t.brief.noneDiscussing,
    },
    { id: "brief-rejected", title: t.brief.rejected, tone: "rejected", rows: brief.rejected, emptyText: t.brief.noneRejected },
    { id: "brief-notes", title: t.brief.notes, tone: "neutral", rows: brief.notes, emptyText: t.brief.noNotes },
  ];
}

export function isIdeaPart(part: BriefPart): boolean {
  return part.tone !== "neutral";
}

/** Only a decision carries a reason worth showing; ideas still under discussion and notes have none. */
export function toIdeaReason(part: BriefPart, idea: BriefIdea): string | null {
  if (part.tone !== "decided" && part.tone !== "rejected") return null;
  return idea.reason || null;
}

export function toIdeaPeople(part: BriefPart, idea: BriefIdea): string {
  const raised = format(t.brief.raisedBy, { name: idea.authorName });
  if ((part.tone !== "decided" && part.tone !== "rejected") || !idea.deciderName) return raised;
  const decided = format(part.tone === "decided" ? t.brief.decidedBy : t.brief.rejectedBy, { name: idea.deciderName });
  return `${raised} · ${decided}`;
}

const FULL_PERCENT = 100;

/** Shares of the ideas by status; largest remainders get the rounding so they add up to 100 when any idea exists. */
export function toStatusShares(parts: BriefPart[]): StatusShare[] {
  const ideaParts = parts.filter(isIdeaPart);
  const total = ideaParts.reduce((sum, part) => sum + part.rows.length, 0);
  const exactShares = ideaParts.map((part) => (total === 0 ? 0 : (part.rows.length / total) * FULL_PERCENT));
  const percents = exactShares.map(Math.floor);
  const missing = total === 0 ? 0 : FULL_PERCENT - percents.reduce((sum, percent) => sum + percent, 0);
  const byRemainder = exactShares
    .map((share, index) => ({ index, remainder: share - Math.floor(share) }))
    .sort((left, right) => right.remainder - left.remainder);
  for (const { index } of byRemainder.slice(0, missing)) percents[index] += 1;
  return ideaParts.map((part, index) => ({
    id: part.id,
    tone: part.tone,
    title: part.title,
    count: part.rows.length,
    percent: percents[index],
  }));
}
