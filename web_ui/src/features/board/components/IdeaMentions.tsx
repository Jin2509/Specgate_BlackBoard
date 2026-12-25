// Lists the ideas whose comments mention this one, each linking back to its card.
import { t } from "@/lib/i18n";
import type { CommentReference } from "@/types/comment";

export function IdeaMentions({ numbers, references }: { numbers: readonly number[]; references: readonly CommentReference[] }) {
  const referencesByNumber = new Map(references.map((reference) => [reference.number, reference]));
  const mentions = numbers.flatMap((number) => referencesByNumber.get(number) ?? []);
  if (mentions.length === 0) return null;
  const [before, after = ""] = t.board.referencedBy.split("{numbers}");

  return (
    <p className="flex flex-wrap items-center gap-1 pl-3 text-[0.6875rem] text-subtle">
      {before}
      {mentions.map((reference) => (
        <a
          key={reference.number}
          href={reference.href}
          title={reference.label}
          className="rounded bg-primary/10 px-1 font-mono font-medium text-primary-strong hover:underline"
        >
          #{reference.number}
        </a>
      ))}
      {after}
    </p>
  );
}
