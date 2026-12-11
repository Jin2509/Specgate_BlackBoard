// Defines a member's note under an idea in discussion or under a subtask.
export interface Comment {
  id: number;
  authorName: string;
  text: string;
  at: string;
}

/** A note whose time was formatted on the server. */
export interface CommentView extends Comment {
  atLabel: string;
}
