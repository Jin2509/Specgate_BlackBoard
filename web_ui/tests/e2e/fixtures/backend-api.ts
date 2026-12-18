// Prepares test data straight through the backend API so each scenario only drives the screens it is about.
import { readFile, rm } from "node:fs/promises";
import path from "node:path";

import { expect, type APIRequestContext, type APIResponse } from "@playwright/test";

import { API_URL, MAIL_OUTBOX_DIR } from "../support/e2e-environment";

export const VALID_API_KEY = "sk-e2e-valid-key-aaaaaaaaaaaa1234";
export const INVALID_API_KEY = "sk-short";
export const QUOTA_API_KEY = "sk-e2e-quota-key-aaaaaaaaaaaa0000";

export interface TestUser {
  email: string;
  displayName: string;
  token: string;
  id: string;
  personalWorkspaceId: string;
}

export interface TestWorkspace {
  id: string;
  name: string;
  joinCode: string;
}

export interface TestChannel {
  id: string;
  name: string;
}

export interface ChannelMessage {
  id: string;
  text: string;
}

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export class BackendApi {
  constructor(private readonly request: APIRequestContext) {}

  async call(method: HttpMethod, resourcePath: string, options: { token?: string; body?: unknown } = {}): Promise<APIResponse> {
    return this.request.fetch(`${API_URL}${resourcePath}`, {
      method,
      headers: options.token ? { Authorization: `Bearer ${options.token}` } : {},
      data: options.body,
    });
  }

  async callJson<TBody>(
    method: HttpMethod,
    resourcePath: string,
    options: { token?: string; body?: unknown } = {},
  ): Promise<TBody> {
    const response = await this.call(method, resourcePath, options);
    expect(response.ok(), `${method} ${resourcePath}: ${response.status()} ${await response.text()}`).toBe(true);
    return (await response.json()) as TBody;
  }

  /** Wait for the code the backend writes to the e2e mail outbox, then take it out, as a user reads an email once. */
  async getEmailCode(email: string): Promise<string> {
    const file = path.join(MAIL_OUTBOX_DIR, `${email.toLowerCase()}.json`);
    let code = "";
    await expect
      .poll(async () => {
        code = await readFile(file, "utf8")
          .then((text) => (JSON.parse(text) as { code: string }).code)
          .catch(() => "");
        return code;
      })
      .not.toBe("");
    await rm(file, { force: true });
    return code;
  }

  async createEmailCode(email: string): Promise<APIResponse> {
    return this.call("POST", "/auth/email-codes", { body: { email } });
  }

  /** Sign up by email code, the way a new user does it, and return the session token. */
  async createUser(email: string, displayName: string): Promise<TestUser> {
    await this.callJson("POST", "/auth/email-codes", { body: { email } });
    const code = await this.getEmailCode(email);
    const session = await this.callJson<{ token: string; user: { id: string } }>("POST", "/auth/email-sessions", {
      body: { email, code, displayName },
    });
    const me = await this.callJson<{ personalWorkspaceId: string }>("GET", "/me", { token: session.token });
    return { email, displayName, token: session.token, id: session.user.id, personalWorkspaceId: me.personalWorkspaceId };
  }

  async saveKey(user: TestUser, apiKey: string = VALID_API_KEY): Promise<void> {
    await this.callJson("PUT", "/me/key", { token: user.token, body: { provider: "anthropic", apiKey } });
  }

  async createWorkspace(
    owner: TestUser,
    input: { name: string; brief?: string; visibility?: "hidden" | "discoverable" },
  ): Promise<TestWorkspace> {
    return this.callJson<TestWorkspace>("POST", "/workspaces", {
      token: owner.token,
      body: { brief: "Pick a topic for the verification course project", visibility: "hidden", ...input },
    });
  }

  /** Only the owner may create a channel; the backend lowercases the name and returns it as stored. */
  async createChannel(owner: TestUser, workspace: TestWorkspace, name: string): Promise<TestChannel> {
    return this.callJson<TestChannel>("POST", `/workspaces/${workspace.id}/channels`, {
      token: owner.token,
      body: { name },
    });
  }

  async createJoinRequest(user: TestUser, code: string, message?: string): Promise<{ id: string }> {
    return this.callJson<{ id: string }>("POST", "/join-requests", { token: user.token, body: { code, message } });
  }

  async updateJoinRequest(user: TestUser, requestId: string, status: "approved" | "rejected" | "cancelled"): Promise<void> {
    await this.callJson("PATCH", `/join-requests/${requestId}`, { token: user.token, body: { status } });
  }

  /** Make the user a member of the workspace: request with its code, then let the owner approve. */
  async addMember(owner: TestUser, workspace: TestWorkspace, member: TestUser): Promise<void> {
    const joinRequest = await this.createJoinRequest(member, workspace.joinCode);
    await this.updateJoinRequest(owner, joinRequest.id, "approved");
  }

  async createMessage(user: TestUser, workspace: TestWorkspace, text: string, channel = "chung"): Promise<ChannelMessage[]> {
    const body = await this.callJson<{ messages: ChannelMessage[] }>(
      "POST",
      `/workspaces/${workspace.id}/channels/${channel}/messages`,
      { token: user.token, body: { text } },
    );
    return body.messages;
  }

  async createBoardItem(
    user: TestUser,
    workspace: TestWorkspace,
    body: string,
    kind: "idea" | "note" = "idea",
  ): Promise<{ number: number }> {
    return this.callJson<{ number: number }>("POST", `/workspaces/${workspace.id}/board`, {
      token: user.token,
      body: { kind, body },
    });
  }

  async createConversation(user: TestUser): Promise<{ id: string }> {
    return this.callJson<{ id: string }>("POST", "/conversations", { token: user.token, body: {} });
  }

  async createTurn(user: TestUser, conversationId: string, text: string): Promise<void> {
    const response = await this.call("POST", `/conversations/${conversationId}/turns`, { token: user.token, body: { text } });
    expect(response.ok(), await response.text()).toBe(true);
  }

  async listTurns(user: TestUser, conversationId: string): Promise<Array<{ id: string; role: string; text: string }>> {
    const conversation = await this.callJson<{ turns: Array<{ id: string; role: string; text: string }> }>(
      "GET",
      `/conversations/${conversationId}`,
      { token: user.token },
    );
    return conversation.turns;
  }

  async createPrivateHighlight(user: TestUser, conversationId: string, turnId: string, text: string): Promise<{ id: string }> {
    return this.callJson<{ id: string }>("POST", "/private-highlights", {
      token: user.token,
      body: { conversationId, turnId, text, color: "yellow" },
    });
  }

  async createTask(
    user: TestUser,
    workspace: TestWorkspace,
    body: string,
    options: { unassigned?: boolean } = {},
  ): Promise<{ number: number }> {
    return this.callJson<{ number: number }>("POST", `/workspaces/${workspace.id}/tasks`, {
      token: user.token,
      body: { body, ...options },
    });
  }

  /** Mint a personal access token for MCP; the plaintext is only in this answer. */
  async createToken(
    user: TestUser,
    name: string,
    scopes: "read" | "read,write" = "read",
  ): Promise<{ id: string; token: string }> {
    return this.callJson<{ id: string; token: string }>("POST", "/me/tokens", {
      token: user.token,
      body: { name, scopes },
    });
  }

  /** Upload one file as multipart form data, the way the attach buttons do. */
  async upload(
    user: TestUser,
    resourcePath: string,
    file: { name: string; mimeType: string; buffer: Buffer },
  ): Promise<APIResponse> {
    return this.request.fetch(`${API_URL}${resourcePath}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${user.token}` },
      multipart: { file },
    });
  }

  /** Create a GitHub identity on the simulated provider screen; a new identity proves its email with a code. */
  async createGithubUser(login: string, displayName: string): Promise<TestUser> {
    const email = `${login}@example.test`;
    await this.callJson("POST", "/auth/email-codes", { body: { email } });
    const code = await this.getEmailCode(email);
    const session = await this.callJson<{ token: string; user: { id: string } }>("POST", "/auth/dev-sessions", {
      body: { provider: "github", login, displayName, email, code },
    });
    const me = await this.callJson<{ personalWorkspaceId: string }>("GET", "/me", { token: session.token });
    return { email, displayName, token: session.token, id: session.user.id, personalWorkspaceId: me.personalWorkspaceId };
  }
}
