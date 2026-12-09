// Marks each part of the summary with its own icon, so parts stay apart without relying on colour.
import { CircleCheck, CircleX, MessagesSquare, NotebookPen, type LucideIcon } from "lucide-react";

import { cn } from "@/utils/cn";

import type { BriefPartTone } from "../utils/brief-parts";

const ICON_BY_TONE: Record<BriefPartTone, LucideIcon> = {
  decided: CircleCheck,
  discussing: MessagesSquare,
  rejected: CircleX,
  neutral: NotebookPen,
};

export function BriefPartIcon({ tone, className }: { tone: BriefPartTone; className?: string }) {
  const Icon = ICON_BY_TONE[tone];
  return <Icon aria-hidden className={cn("size-4 shrink-0 text-muted-foreground", className)} />;
}
