// Defines the idea board, its cards and the brief built from it.
import type { Comment, CommentView } from "./comment";
import type { Profile } from "./profile";
import type { TaskStatus } from "./task";

export type BoardItemKind = "idea" | "note";
export type IdeaStatus = "proposed" | "discussing" | "decided" | "rejected";
export type Decision = "decided" | "rejected";

/** A task on the task board that carries out a decided idea. */
export interface IdeaTask {
  number: number;
  body: string;
  status: TaskStatus;
}

/** How many of the tasks behind a decided idea are done. */
export interface IdeaProgress {
  total: number;
  done: number;
}

export interface BoardItem {
  id: string;
  number: number;
  kind: BoardItemKind;
  body: string;
  status: IdeaStatus | null;
  reason: string | null;
  createdBy: { kind: "human" | "agent"; id: string };
  authorName: string;
  /** A pin of a message and its card: one idea in several parts, each with its own speaker. */
  parts?: Array<{ speaker: string; text: string }>;
  at: string;
  source: { channelId: string | null; messageId: string | null };
  decidedBy?: { id: string; at: string | null };
  deciderName?: string;
  /** Decided ideas only: the tasks that carry the idea out and how many are done. */
  tasks?: IdeaTask[];
  progress?: IdeaProgress;
  comments?: Comment[];
}

/** A board item whose times were formatted on the server, so client components never format dates. */
export interface BoardCard extends BoardItem {
  atLabel: string;
  decidedAtLabel?: string;
  comments?: CommentView[];
}

export interface Board {
  columns: Array<{ status: IdeaStatus; title: string; items: BoardItem[] }>;
  notes: BoardItem[];
}

export interface BriefRow {
  number: number;
  body: string;
  reason: string | null;
  authorName: string;
  deciderName: string | null;
  /** Decided ideas only. */
  tasks?: IdeaTask[];
  progress?: IdeaProgress;
}

export interface Brief {
  id: string;
  workspaceId: string;
  builtAt: string;
  builtBy: Profile | null;
  /** True when the backend builds the summary from the board as it is now, rather than from a saved copy. */
  isLive?: boolean;
  title: string;
  brief: string;
  memberCount: number;
  decided: BriefRow[];
  rejected: BriefRow[];
  discussing: BriefRow[];
  notes: BriefRow[];
  markdown: string;
}
