// Calls the backend the way the Lab 2 unit test cases describe and checks answers against their expected results.
import { expect, type APIResponse } from "@playwright/test";

import type { BackendApi, ChannelMessage, TestUser, TestWorkspace } from "../fixtures/backend-api";

export interface ApiErrorBody {
  error: { code: string; message: string };
}

export interface BoardItem {
  id: string;
  number: number;
  kind: "idea" | "note";
  body: string;
  status: string | null;
  reason: string | null;
  authorName: string;
  createdBy: { kind: string; id: string };
  decidedBy?: { id: string; at: string };
  source: { channelId: string | null; messageId: string | null };
}

export interface Turn {
  id: string;
  role: "user" | "assistant";
  text: string;
  model?: string;
  error?: string;
}

export interface PassageStatus {
  edited: boolean;
  partial: boolean;
  cutStart: boolean;
  cutEnd: boolean;
}

/** Assert the status, the stable error code and, when the case gives it word for word, the message. */
export async function expectApiError(response: APIResponse, status: number, code: string, message?: string): Promise<void> {
  const body = (await response.json()) as ApiErrorBody;
  expect({ status: response.status(), code: body.error.code }).toEqual({ status, code });
  if (message !== undefined) {
    expect(body.error.message).toBe(message);
  }
}

export async function expectSuccess<TBody>(response: APIResponse): Promise<TBody> {
  expect(response.ok(), `${response.status()} ${await response.text()}`).toBe(true);
  return (await response.json()) as TBody;
}

export async function listBoardItems(backendApi: BackendApi, user: TestUser, workspace: TestWorkspace): Promise<BoardItem[]> {
  const board = await backendApi.callJson<{ columns: Array<{ items: BoardItem[] }>; notes: BoardItem[] }>(
    "GET",
    `/workspaces/${workspace.id}/board`,
    { token: user.token },
  );
  return [...board.columns.flatMap((column) => column.items), ...board.notes].sort((a, b) => a.number - b.number);
}

export async function postMessage(
  backendApi: BackendApi,
  user: TestUser,
  workspace: TestWorkspace,
  body: { text: string; replyToId?: string },
  channel = "chung",
): Promise<APIResponse> {
  return backendApi.call("POST", `/workspaces/${workspace.id}/channels/${channel}/messages`, { token: user.token, body });
}

/** Post one message and return the person's own message, leaving out any system reply. */
export async function createOwnMessage(
  backendApi: BackendApi,
  user: TestUser,
  workspace: TestWorkspace,
  text: string,
  channel = "chung",
): Promise<ChannelMessage> {
  const messages = await backendApi.createMessage(user, workspace, text, channel);
  return messages[0];
}

/** Ask the agent without streaming, so the answer comes back as one JSON body. */
export async function askAgent(
  backendApi: BackendApi,
  user: TestUser,
  conversationId: string,
  text: string,
): Promise<APIResponse> {
  return backendApi.call("POST", `/conversations/${conversationId}/turns?stream=false`, { token: user.token, body: { text } });
}

export async function askAgentForAnswer(
  backendApi: BackendApi,
  user: TestUser,
  conversationId: string,
  text: string,
): Promise<{ user: Turn; turn: Turn }> {
  return expectSuccess<{ user: Turn; turn: Turn }>(await askAgent(backendApi, user, conversationId, text));
}

export async function getConversation(
  backendApi: BackendApi,
  user: TestUser,
  conversationId: string,
): Promise<{ title: string; turns: Turn[] }> {
  return backendApi.callJson<{ title: string; turns: Turn[] }>("GET", `/conversations/${conversationId}`, { token: user.token });
}

export function toPassageStatus(body: PassageStatus): PassageStatus {
  return { edited: body.edited, partial: body.partial, cutStart: body.cutStart, cutEnd: body.cutEnd };
}
