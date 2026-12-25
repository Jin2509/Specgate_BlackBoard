// Renders a note's text, turning each #number it mentions into a link to that idea.
import type { ReactNode } from "react";

import type { CommentReference } from "@/types/comment";

const REFERENCE_PATTERN = /#(\d+)/g;

export function CommentText({
  text,
  refs = [],
  references = [],
}: {
  text: string;
  /** Numbers the server recognised as mentions; anything else stays plain text. */
  refs?: readonly number[];
  references?: readonly CommentReference[];
}) {
  const referencesByNumber = new Map(references.map((reference) => [reference.number, reference]));
  const parts: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(REFERENCE_PATTERN)) {
    const reference = referencesByNumber.get(Number(match[1]));
    if (!reference || !refs.includes(reference.number)) continue;
    parts.push(text.slice(cursor, match.index));
    parts.push(
      <a
        key={match.index}
        href={reference.href}
        title={reference.label}
        className="rounded bg-primary/10 px-1 font-mono text-[0.6875rem] font-medium text-primary-strong hover:underline"
      >
        {match[0]}
      </a>,
    );
    cursor = match.index + match[0].length;
  }
  parts.push(text.slice(cursor));
  return <>{parts}</>;
}
