"use server";
// Adds board cards, moves ideas to discussion, decides or rejects them, and lets the owner write decided ideas.
import { revalidatePath } from "next/cache";

import { requireSession } from "@/features/auth/server";
import { toErrorMessage } from "@/lib/api/http-client";
import { callApi } from "@/lib/api/server-api";
import { t } from "@/lib/i18n";
import type { BoardItem, BoardItemKind, Decision } from "@/types/board";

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

/** Any member notes an idea that is being discussed. */
export async function createIdeaComment(workspaceId: string, number: number, text: string): Promise<BoardOutcome<null>> {
  return runAction(t.comments.failed, () =>
    callApi<null>(`${toBoardPath(workspaceId)}/${number}/comments`, { method: "POST", body: { text } }),
  );
}

export async function updateIdeaToDiscussing(workspaceId: string, number: number): Promise<BoardOutcome<BoardItem>> {
  return runAction(t.board.discussFailed, () =>
    callApi<BoardItem>(`${toBoardPath(workspaceId)}/${number}/status`, { method: "PUT", body: { status: "discussing" } }),
  );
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
