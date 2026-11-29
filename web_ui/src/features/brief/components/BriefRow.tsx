// Renders one idea of the summary: its board number, its words, and the reason and people underneath.
import { cn } from "@/utils/cn";
import { TONE_CLASSES, type Tone } from "@/utils/tone";

export function BriefRow({
  number,
  body,
  reason,
  people,
  tone,
  isMuted = false,
}: {
  number?: number;
  body: string;
  reason?: string | null;
  people?: string;
  tone: Tone;
  isMuted?: boolean;
}) {
  const toneClasses = TONE_CLASSES[tone];
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      {number !== undefined ? (
        <span
          className={cn(
            "tabular mt-0.5 flex h-6 min-w-9 shrink-0 items-center justify-center rounded-md border px-1.5 text-xs font-semibold",
            toneClasses.soft,
            toneClasses.line,
            toneClasses.text,
          )}
        >
          #{number}
        </span>
      ) : (
        <span aria-hidden className={cn("mt-2 size-1.5 shrink-0 rounded-full", toneClasses.bar)} />
      )}
      <div className="min-w-0 flex-1">
        <p className={cn("text-[0.9375rem] leading-relaxed text-foreground", isMuted && "text-muted-foreground")}>{body}</p>
        {reason ? <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">{reason}</p> : null}
        {people ? <p className="mt-1 text-xs text-subtle">{people}</p> : null}
      </div>
    </li>
  );
}
