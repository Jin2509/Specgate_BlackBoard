// Builds the harness configuration snippet that points at the SpecGate MCP server.
export const MCP_TOKEN_ENV_NAME = "SPECGATE_TOKEN";

/** A project `.mcp.json` for Claude Code; the token stays in the environment so the file is safe to commit. */
export function toClaudeCodeMcpConfig(serverUrl: string): string {
  const config = {
    mcpServers: {
      specgate: {
        type: "http",
        url: serverUrl,
        headers: { Authorization: `Bearer \${${MCP_TOKEN_ENV_NAME}}` },
      },
    },
  };
  return JSON.stringify(config, null, 2);
}
