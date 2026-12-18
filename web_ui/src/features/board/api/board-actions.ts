"use server";
// Adds board cards, handles idea comments, decides, rejects or reopens ideas, and writes decided ideas.
import { revalidatePath } from "next/cache";

import { requireSession } from "@/features/auth/server";
import { toErrorMessage } from "@/lib/api/http-client";
import { callApi } from "@/lib/api/server-api";
import { t } from "@/lib/i18n";
import type { BoardItem, BoardItemKind, Decision, IdeaStatus } from "@/types/board";

export type BoardOutcome<T> = { ok: true; value: T } | { ok: false; error: string };

function toBoardPath(workspaceId: string): string {
  return `/workspaces/${encodeURIComponent(workspaceId)}/board`;
}

async function runAction<T>(fallbackMessage: string, call: () => Promise<T>): Promise<BoardOutcome<T>> {
  await requireSession();
  try {
    const value = await call();
    revalidatePath("/", "layout");
    return { ok: true, value };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error, fallbackMessage) };
  }
}

export async function createBoardItem(input: {
  workspaceId: string;
  kind: BoardItemKind;
  body: string;
}): Promise<BoardOutcome<BoardItem>> {
  return runAction(t.board.addFailed, () =>
    callApi<BoardItem>(toBoardPath(input.workspaceId), { method: "POST", body: { kind: input.kind, body: input.body } }),
  );
}

/** Decide or reject an idea; owner only, a reason is required and agents never decide. */
export async function updateIdeaDecision(input: {
  workspaceId: string;
  number: number;
  decision: Decision;
  reason: string;
}): Promise<BoardOutcome<BoardItem>> {
  return runAction(t.board.decideFailed, () =>
    callApi<BoardItem>(`${toBoardPath(input.workspaceId)}/${input.number}/decision`, {
      method: "PUT",
      body: { decision: input.decision, reason: input.reason },
    }),
  );
}

function toIdeaPath(workspaceId: string, number: number): string {
  return `${toBoardPath(workspaceId)}/${number}`;
}

/** Any member comments on an idea in discussion, or replies to a comment. */
export async function createIdeaComment(input: {
  workspaceId: string;
  number: number;
  text: string;
  parentId: number | null;
}): Promise<BoardOutcome<null>> {
  return runAction(t.comments.failed, () =>
    callApi<null>(`${toIdeaPath(input.workspaceId, input.number)}/comments`, {
      method: "POST",
      body: { text: input.text, parentId: input.parentId },
    }),
  );
}

export async function updateIdeaComment(input: {
  workspaceId: string;
  number: number;
  commentId: number;
  text: string;
}): Promise<BoardOutcome<void>> {
  return runAction(t.comments.failed, () =>
    callApi<void>(`${toIdeaPath(input.workspaceId, input.number)}/comments/${input.commentId}`, {
      method: "PATCH",
      body: { text: input.text },
    }),
  );
}

export async function deleteIdeaComment(workspaceId: string, number: number, commentId: number): Promise<BoardOutcome<void>> {
  return runAction(t.comments.deleteFailed, () =>
    callApi<void>(`${toIdeaPath(workspaceId, number)}/comments/${commentId}`, { method: "DELETE" }),
  );
}

export async function markIdeaRead(workspaceId: string, number: number): Promise<BoardOutcome<void>> {
  return runAction(t.comments.failed, () => callApi<void>(`${toIdeaPath(workspaceId, number)}/read`, { method: "POST" }));
}

/** Owner only: put a decided or rejected idea back into discussion. */
export async function reopenIdea(workspaceId: string, number: number, reason: string): Promise<BoardOutcome<BoardItem>> {
  return runAction(t.board.reopenFailed, () =>
    callApi<BoardItem>(`${toIdeaPath(workspaceId, number)}/reopen`, { method: "POST", body: { reason } }),
  );
}

/** Owner only: a card dragged between columns. A closed idea is reopened first, so its history keeps the old decision. */
export async function moveIdea(input: {
  workspaceId: string;
  number: number;
  from: IdeaStatus;
  to: IdeaStatus;
  reason: string;
}): Promise<BoardOutcome<null>> {
  const path = toIdeaPath(input.workspaceId, input.number);
  const reason = input.reason;
  return runAction(t.board.moveFailed, async () => {
    if (input.from !== "discussing") await callApi<BoardItem>(`${path}/reopen`, { method: "POST", body: { reason } });
    if (input.to !== "discussing") {
      await callApi<BoardItem>(`${path}/decision`, { method: "PUT", body: { decision: input.to, reason } });
    }
    return null;
  });
}

/** Owner only: write a decided idea on the board, by hand or rewritten from members' messages. */
export async function createDecision(input: {
  workspaceId: string;
  body: string;
  reason: string;
  sourceMessageIds: string[];
}): Promise<BoardOutcome<BoardItem>> {
  return runAction(t.board.decideFailed, () =>
    callApi<BoardItem>(`${toBoardPath(input.workspaceId)}/decisions`, {
      method: "POST",
      body: { body: input.body, reason: input.reason || null, sourceMessageIds: input.sourceMessageIds },
    }),
  );
}
