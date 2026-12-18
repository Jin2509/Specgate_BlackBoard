// Defines a member's comment under an idea or note under a subtask.
export interface Comment {
  id: number;
  /** Set on a reply; replies go one level deep. */
  parentId: number | null;
  authorId: string;
  authorName: string;
  text: string;
  at: string;
  isEdited: boolean;
  /** Listed without its words while replies still hang from it. */
  isDeleted: boolean;
}

/** A note whose time was formatted on the server. */
export interface CommentView extends Comment {
  atLabel: string;
}
