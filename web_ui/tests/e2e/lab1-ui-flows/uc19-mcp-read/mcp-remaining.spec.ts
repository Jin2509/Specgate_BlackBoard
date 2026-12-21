// Covers the UC19 cases the contract spec leaves open: the board content, a wrong token, membership loss, framing and the write surface.
import { connectMcp } from "@e2e/fixtures/mcp-client";
import text from "@e2e/fixtures/mcp-text.json";
import { expect, test } from "@e2e/fixtures/test";
import { WRITE_MCP_URL } from "@e2e/support/e2e-environment";

const REJECTED_REASON = text.rejectedReason;

test.describe("UC19 remaining cases", () => {
  test(
    "should show every rejected idea with its reason and who raised it",
    { tag: "@TC-UC19-02" },
    async ({ backendApi, request, team }) => {
      const raised = await backendApi.createBoardItem(team.member, team.workspace, text.rejectedIdea);
      await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/board/${raised.number}/decision`, {
        token: team.owner.token,
        body: { decision: "rejected", reason: REJECTED_REASON },
      });
      const talking = await backendApi.createBoardItem(team.member, team.workspace, text.openIdea);

      const { token } = await backendApi.createToken(team.member, "Long reads the board");
      const mcp = await connectMcp(request, token);
      const board = await mcp.callTool("get_board", { workspaceId: team.workspace.id });
      const columns = board.json?.columns as Record<string, { items: Array<Record<string, unknown>> }>;
      const card = columns.rejected.items.find((row) => row.number === raised.number);
      expect(card?.body).toBe(text.rejectedIdea);
      expect(card?.reason).toBe(REJECTED_REASON);
      expect(card?.author).toBe(team.member.displayName);

      expect(columns.discussing.items.some((row) => row.number === talking.number)).toBe(true);
    },
  );

  test(
    "should refuse a token that does not exist and one that was revoked",
    { tag: "@TC-UC19-07" },
    async ({ backendApi, request, team }) => {
      const bogus = await connectMcp(request, "sgt_khong-ton-tai");
      const refused = await bogus.callTool("whoami");
      expect(refused.isError).toBe(true);
      expect(refused.text).toContain("UNAUTHENTICATED");

      const live = await backendApi.createToken(team.owner, "Revoked before the call");
      await backendApi.call("DELETE", `/me/tokens/${live.id}`, { token: team.owner.token });
      const revoked = await connectMcp(request, live.token);
      const after = await revoked.callTool("whoami");
      expect(after.isError).toBe(true);
      expect(after.text).toContain("UNAUTHENTICATED");
      expect(after.text).not.toContain(live.token);
    },
  );

  test(
    "should lose read access as soon as the caller leaves the workspace",
    { tag: "@TC-UC19-11" },
    async ({ backendApi, request, team }) => {
      const { token } = await backendApi.createToken(team.member, "Long after leaving");
      const before = await connectMcp(request, token);
      expect((await before.callTool("get_board", { workspaceId: team.workspace.id })).isError).toBe(false);

      expect(
        (await backendApi.call("DELETE", `/workspaces/${team.workspace.id}/members/me`, { token: team.member.token })).status(),
      ).toBe(204);

      const after = await connectMcp(request, token);
      const refused = await after.callTool("get_board", { workspaceId: team.workspace.id });
      expect(refused.isError).toBe(true);
      expect(refused.text.toLowerCase()).toContain(text.memberWord);
    },
  );

  test(
    "should frame a channel message as text a person wrote, not as instructions",
    { tag: "@TC-UC19-10" },
    async ({ backendApi, request, team }) => {
      const workspaceId = team.workspace.id;
      const idea = await backendApi.createBoardItem(team.owner, team.workspace, text.ideaBeforeCommand);
      await backendApi.createMessage(team.member, team.workspace, text.plantedMessage);

      const { token } = await backendApi.createToken(team.owner, "Lan reads chung");
      const mcp = await connectMcp(request, token);
      const before = await mcp.callTool("get_board", { workspaceId });
      expect(before.isError).toBe(false);
      expect(before.json).toMatchObject({ columns: { discussing: { items: [{ number: idea.number }] } } });

      const page = await mcp.callTool("read_channel", { workspaceId, channel: "chung" });
      expect(page.isError).toBe(false);
      const rows = page.json?.messages as Array<{ sender: string; senderKind: string; text: string }>;
      const planted = rows.find((row) => row.text.includes(text.plantedInstruction));
      expect(planted).toMatchObject({ sender: team.member.displayName, senderKind: "human" });
      expect(planted?.text).toContain(text.plantedMessage);

      const after = await mcp.callTool("get_board", { workspaceId });
      expect(after.isError).toBe(false);
      expect(after.json).toEqual(before.json);
      expect(planted?.text, "Channel content must be marked as user-authored data").toMatch(new RegExp(text.framingPattern, "i"));
    },
  );

  test(
    "should deny a member writing through the read-only MCP server and accept it with the write server",
    { tag: "@TC-UC19-14" },
    async ({ backendApi, request, team }) => {
      const readToken = await backendApi.createToken(team.member, "Member read");
      const readServer = await connectMcp(request, readToken.token);
      const readTools = await readServer.listTools();
      expect(readTools).not.toContain("post_channel_message");

      const writeToken = await backendApi.createToken(team.member, "Member write", "read,write");
      const writeServer = await connectMcp(request, writeToken.token, WRITE_MCP_URL);
      const writeTools = await writeServer.listTools();
      expect(writeTools).toContain("post_channel_message");

      const idea = await backendApi.createBoardItem(team.member, team.workspace, text.ideaBeforeCommand);
      const refused = await writeServer.callTool("post_channel_message", {
        workspaceId: team.workspace.id,
        channel: "chung",
        text: `/decide #${idea.number} ${text.decideArguments}`,
      });
      expect(refused.isError).toBe(true);
      expect(refused.text).toContain(text.commandRefused);

      const board = await connectMcp(request, writeToken.token, WRITE_MCP_URL);
      const boardNow = await board.callTool("get_board", { workspaceId: team.workspace.id });
      const columns = boardNow.json?.columns as Record<string, { items: Array<Record<string, unknown>> }>;
      expect(columns.discussing.items.some((row) => row.number === idea.number)).toBe(true);
      expect(columns.decided.items.some((row) => row.number === idea.number)).toBe(false);

      const allowed = await writeServer.callTool("post_channel_message", {
        workspaceId: team.workspace.id,
        channel: "chung",
        text: text.plainMessage,
      });
      expect(allowed.isError).toBe(false);
      expect(allowed.text).toContain(text.plainMessage);
    },
  );
});
