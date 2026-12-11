// Formats the time of each note on the server.
import type { Comment, CommentView } from "@/types/comment";

import { toDayClock } from "./date-format";

export function toCommentViews(comments: readonly Comment[] = []): CommentView[] {
  return comments.map((comment) => ({ ...comment, atLabel: toDayClock(comment.at) }));
}
