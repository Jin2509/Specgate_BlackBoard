// Covers the UC19 read contract through the real MCP transport: truncation, paging, membership, privacy and read-only tokens.
import type { BackendApi, TestUser, TestWorkspace } from "@e2e/fixtures/backend-api";
import { connectMcp } from "@e2e/fixtures/mcp-client";
import text from "@e2e/fixtures/mcp-text.json";
import { expect, test } from "@e2e/fixtures/test";
import { API_URL } from "@e2e/support/e2e-environment";

// The dev server drops a keep-alive connection when a burst of writes arrives; seeding retries once so the
// contract under test, not the transport, decides the result.
async function seedMessages(backendApi: BackendApi, user: TestUser, workspace: TestWorkspace, count: number) {
  for (let index = 0; index < count; index += 1) {
    try {
      await backendApi.createMessage(user, workspace, `${text.seedMessage} ${index}`);
    } catch {
      await backendApi.createMessage(user, workspace, `${text.seedMessage} ${index}`);
    }
  }
}

async function seedBoardItems(backendApi: BackendApi, user: TestUser, workspace: TestWorkspace, count: number) {
  const filler = text.seedFiller.repeat(8);
  for (let index = 0; index < count; index += 1) {
    try {
      await backendApi.createBoardItem(
        user,
        workspace,
        `${filler} ${text.seedItem} ${index}.`,
        index % 2 === 0 ? "idea" : "note",
      );
    } catch {
      await backendApi.createBoardItem(
        user,
        workspace,
        `${filler} ${text.seedItem} ${index}.`,
        index % 2 === 0 ? "idea" : "note",
      );
    }
  }
}

test.describe("UC19 read contract", () => {
  test(
    "should mark a long brief as cut and report its full length",
    { tag: "@TC-UC19-03" },
    async ({ backendApi, request, team }) => {
      test.setTimeout(300_000);
      await seedBoardItems(backendApi, team.owner, team.workspace, 30);
      await backendApi.callJson("POST", `/workspaces/${team.workspace.id}/brief`, { token: team.owner.token });

      const { token } = await backendApi.createToken(team.member, "Long reads the brief");
      const mcp = await connectMcp(request, token);
      const result = await mcp.callTool("get_brief", { workspaceId: team.workspace.id });

      expect(result.isError).toBe(false);
      expect(result.json?.truncated).toBe(true);
      expect(result.json?.fullLength).toBeGreaterThan(8000);
      expect((result.json?.content as string).length).toBeLessThanOrEqual(8000);
    },
  );

  test(
    "should read a channel in pages and never repeat or overshoot",
    { tag: "@TC-UC19-04" },
    async ({ backendApi, request, team }) => {
      test.setTimeout(300_000);
      await seedMessages(backendApi, team.member, team.workspace, 62);

      const { token } = await backendApi.createToken(team.member, "Long reads chung");
      const mcp = await connectMcp(request, token);

      const first = await mcp.callTool("read_channel", { workspaceId: team.workspace.id, channel: "chung", limit: 50 });
      expect(first.json?.returned).toBe(50);
      const firstPage = first.json?.messages as Array<{ seq: number; sender: string }>;
      expect(firstPage.every((row) => row.seq > 0 && typeof row.sender === "string")).toBe(true);

      const second = await mcp.callTool("read_channel", {
        workspaceId: team.workspace.id,
        channel: "chung",
        limit: 50,
        before: first.json?.prevCursor,
      });
      const secondPage = second.json?.messages as Array<{ seq: number }>;
      expect(secondPage.length).toBeGreaterThan(0);
      expect(Math.max(...secondPage.map((row) => row.seq))).toBeLessThan(Math.min(...firstPage.map((row) => row.seq)));

      const wide = await mcp.callTool("read_channel", { workspaceId: team.workspace.id, channel: "chung", limit: 500 });
      expect(wide.json?.returned).toBeLessThanOrEqual(200);
    },
  );

  test(
    "should answer not-a-member for a workspace the caller never joined",
    { tag: "@TC-UC19-05" },
    async ({ backendApi, request, createUser, team }) => {
      const trang = await createUser("Trang");
      const { token } = await backendApi.createToken(trang, "Trang asks");
      const mcp = await connectMcp(request, token);

      const result = await mcp.callTool("get_board", { workspaceId: team.workspace.id });
      expect(result.isError).toBe(true);
      expect(result.text.toLowerCase()).toContain(text.memberWord);
      expect(result.text).not.toContain(text.emptyBoardPhrase);
    },
  );

  test("should hide another person's private conversation", { tag: "@TC-UC19-06" }, async ({ backendApi, request, team }) => {
    const lanConversation = await backendApi.createConversation(team.owner);
    await backendApi.createTurn(team.owner, lanConversation.id, `${text.privateNote}.`);

    const { token } = await backendApi.createToken(team.member, "Long peeks");
    const mcp = await connectMcp(request, token);
    const result = await mcp.callTool("get_conversation_context", { conversationId: lanConversation.id });

    expect(result.isError).toBe(true);
    expect(result.text.toLowerCase()).toContain(text.notFound);
    expect(result.text).not.toContain(text.privateNote);
  });

  test(
    "should offer only the ten read tools while the write flag is off",
    { tag: "@TC-UC19-08" },
    async ({ backendApi, request, team }) => {
      const { token } = await backendApi.createToken(team.owner, "Surface check");
      const mcp = await connectMcp(request, token);
      const tools = await mcp.listTools();

      expect(tools).toHaveLength(10);
      for (const writeTool of ["post_channel_message", "create_board_item", "create_task", "set_task_status"]) {
        expect(tools).not.toContain(writeTool);
      }
    },
  );

  test("should refuse a write made with a read-only token", { tag: "@TC-UC19-12" }, async ({ backendApi, team }) => {
    const { token } = await backendApi.createToken(team.owner, "Read only");
    const refused = await backendApi.call("POST", `/workspaces/${team.workspace.id}/channels/chung/messages`, {
      token,
      body: { text: text.readOnlyWrite },
    });
    expect(refused.status()).toBe(403);
    expect((await refused.json()).error.code).toBe("TOKEN_SCOPE");

    const minted = await backendApi.call("POST", "/me/tokens", {
      token,
      body: { name: text.escalationTokenName, scopes: "read,write" },
    });
    expect(minted.status()).toBe(403);

    const key = await backendApi.call("DELETE", "/me/key", { token });
    expect(key.status()).toBe(403);

    const kept = await backendApi.call("GET", "/me/key", { token: team.owner.token });
    expect(kept.status()).toBe(200);
    expect((await kept.json()).key.keyLast4).toBeTruthy();
  });

  test(
    "should not accept a personal token as a browser session",
    { tag: "@TC-UC19-13" },
    async ({ backendApi, request, team }) => {
      const { token } = await backendApi.createToken(team.owner, "Not a session");

      const asCookie = await request.fetch(`${API_URL}/me`, { headers: { Cookie: `sg_session=${token}` } });
      expect(asCookie.status()).toBe(401);

      const asHeader = await backendApi.call("GET", "/me", { token });
      expect(asHeader.status()).toBe(200);
      expect((await asHeader.json()).user.displayName).toBe(team.owner.displayName);

      const sessionInHarness = await connectMcp(request, team.owner.token);
      const result = await sessionInHarness.callTool("whoami");
      expect(result.isError).toBe(true);
      expect(result.text).toContain("UNAUTHENTICATED");
    },
  );
});
