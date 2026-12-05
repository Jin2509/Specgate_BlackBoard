// Reads the personal workspace data: key settings, access tokens, conversations, agent context, private highlights and send targets.
import { cache } from "react";

import { getMe } from "@/features/auth/server";
import { getWorkspace } from "@/features/workspace/server";
import { callApi } from "@/lib/api/server-api";
import type { AccessToken } from "@/types/access-token";
import type { KeySettings } from "@/types/agent";
import type { Conversation, ConversationSummary, PrivateHighlightList } from "@/types/conversation";
import type { ContextResponse } from "@/types/highlight";

import type { SendTarget } from "../utils/private-highlight-item";

function toConversationPath(conversationId: string): string {
  return `/conversations/${encodeURIComponent(conversationId)}`;
}

export const getKeySettings = cache(() => callApi<KeySettings>("/me/key"));

export const listAccessTokens = cache(() => callApi<AccessToken[]>("/me/tokens"));

export const listConversations = cache(() => callApi<ConversationSummary[]>("/conversations"));

export const getConversation = cache((conversationId: string) => callApi<Conversation>(toConversationPath(conversationId)));

export const getAgentContext = cache((conversationId: string) =>
  callApi<ContextResponse>(`${toConversationPath(conversationId)}/context`),
);

export const listPrivateHighlights = cache((filters: { color?: string; conversationId?: string; kind?: string } = {}) =>
  callApi<PrivateHighlightList>("/private-highlights", { query: filters }),
);

/** The shared workspaces, with their channels, that a private highlight can be sent to. */
export const listSendTargets = cache(async (): Promise<SendTarget[]> => {
  const me = await getMe();
  const sharedWorkspaces = await Promise.all(me.workspaces.map((shared) => getWorkspace(shared.id).catch(() => null)));
  return sharedWorkspaces.flatMap((shared) =>
    shared && shared.channels
      ? [{ id: shared.id, name: shared.name, myName: shared.myName ?? me.user.displayName, channels: shared.channels }]
      : [],
  );
});
