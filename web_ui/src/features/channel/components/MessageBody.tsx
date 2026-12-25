"use client";
// Renders a channel message's words as Markdown, keeping its mentions, commands and the viewer's chalk marks.
import { Markdown } from "@/components/Markdown";
import type { Segment } from "@/types/message";

import { COMMAND_CLASS_NAME, MENTION_CLASS_NAME } from "./MessageSegment";
import { rehypeMessageAnnotations, type MessageToken } from "../utils/message-annotations";

function toTokens(segments: Segment[]): MessageToken[] {
  return segments.flatMap((segment) => {
    if (segment.t === "mention") return [{ text: `@${segment.v}`, className: MENTION_CLASS_NAME }];
    if (segment.t === "command") return [{ text: segment.v, className: COMMAND_CLASS_NAME }];
    return [];
  });
}

export function MessageBody({
  text,
  segments,
  marks,
  className,
}: {
  text: string;
  segments: Segment[];
  marks: readonly string[];
  className: string;
}) {
  return (
    <div data-part-body className="text-[0.9375rem] text-foreground">
      <Markdown
        text={text}
        className={className}
        rehypePlugins={[[rehypeMessageAnnotations, { tokens: toTokens(segments), marks }]]}
      />
    </div>
  );
}
