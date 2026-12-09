"use server";
// Creates, revokes and clears out the personal access tokens a harness uses to reach the MCP server.
import { revalidatePath } from "next/cache";

import { requireMe } from "@/features/auth/server";
import { toErrorMessage } from "@/lib/api/http-client";
import { callApi } from "@/lib/api/server-api";
import { t } from "@/lib/i18n";
import type { CreatedAccessToken } from "@/types/access-token";

export interface AccessTokenFormState {
  error?: string;
  /** The plaintext token, present only in the state right after creation. */
  token?: string;
  name?: string;
}

const TOKENS_PATH = "/me/tokens";

export async function createAccessToken(_previous: AccessTokenFormState, formData: FormData): Promise<AccessTokenFormState> {
  await requireMe();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: t.accessTokens.nameRequired };
  let created: CreatedAccessToken;
  try {
    created = await callApi<CreatedAccessToken>(TOKENS_PATH, { method: "POST", body: { name, scopes: "read" } });
  } catch (error) {
    return { error: toErrorMessage(error, t.accessTokens.createFailed) };
  }
  revalidatePath("/", "layout");
  return { token: created.token, name: created.name };
}

export async function deleteRevokedAccessTokens(): Promise<AccessTokenFormState> {
  await requireMe();
  try {
    await callApi(`${TOKENS_PATH}/revoked`, { method: "DELETE" });
  } catch (error) {
    return { error: toErrorMessage(error, t.accessTokens.deleteRevokedFailed) };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function revokeAccessToken(tokenId: string): Promise<AccessTokenFormState> {
  await requireMe();
  try {
    await callApi(`${TOKENS_PATH}/${encodeURIComponent(tokenId)}`, { method: "DELETE" });
  } catch (error) {
    return { error: toErrorMessage(error, t.accessTokens.revokeFailed) };
  }
  revalidatePath("/", "layout");
  return {};
}
