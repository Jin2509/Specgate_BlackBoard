// Covers the UC19 main flow: the MCP server tells the caller who they are and lists their workspaces with a read token.
import { connectMcp } from "@e2e/fixtures/mcp-client";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC19 read team data through MCP", () => {
  test(
    "should tell the caller who they are without the full key",
    { tag: "@TC-UC19-01" },
    async ({ request, team, backendApi }) => {
      const { token } = await backendApi.createToken(team.owner, "Whoami");
      const mcp = await connectMcp(request, token);

      const whoami = await mcp.callTool("whoami");
      const workspaces = await mcp.callTool("list_workspaces");
      const workspace = await mcp.callTool("get_workspace", { workspaceId: team.workspace.id });

      expect(whoami.json?.user).toMatchObject({ displayName: team.owner.displayName });
      expect(whoami.json?.keyLast4).toBe("1234");
      expect(whoami.text).not.toContain("sk-e2e-valid-key");
      expect(workspaces.text).toContain(team.workspace.name);
      expect(workspace.text).toContain(team.member.displayName);
    },
  );
});
