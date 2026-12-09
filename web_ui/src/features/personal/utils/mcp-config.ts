// Builds the harness configuration snippets and shell commands that point a harness at the SpecGate MCP server.
export const MCP_TOKEN_ENV_NAME = "SPECGATE_TOKEN";
export const MCP_TOKEN_PLACEHOLDER = "sgt_...";

export const MCP_HARNESSES = ["claudeCode", "cursor", "codex", "lobeHub"] as const;
export type McpHarness = (typeof MCP_HARNESSES)[number];

export const TOKEN_SHELLS = ["unix", "windows"] as const;
export type TokenShell = (typeof TOKEN_SHELLS)[number];

const MCP_SERVER_NAME = "specgate";

/** A project `.mcp.json` for Claude Code; the token stays in the environment so the file is safe to commit. */
export function toClaudeCodeMcpConfig(serverUrl: string): string {
  const config = {
    mcpServers: {
      [MCP_SERVER_NAME]: {
        type: "http",
        url: serverUrl,
        headers: { Authorization: `Bearer \${${MCP_TOKEN_ENV_NAME}}` },
      },
    },
  };
  return JSON.stringify(config, null, 2);
}

/** A `~/.cursor/mcp.json` entry; Cursor reads environment variables through `${env:NAME}`. */
export function toCursorMcpConfig(serverUrl: string): string {
  const config = {
    mcpServers: {
      [MCP_SERVER_NAME]: {
        url: serverUrl,
        headers: { Authorization: `Bearer \${env:${MCP_TOKEN_ENV_NAME}}` },
      },
    },
  };
  return JSON.stringify(config, null, 2);
}

/** A `~/.codex/config.toml` table; Codex sends the named variable as the bearer token. */
export function toCodexMcpConfig(serverUrl: string): string {
  return [`[mcp_servers.${MCP_SERVER_NAME}]`, `url = "${serverUrl}"`, `bearer_token_env_var = "${MCP_TOKEN_ENV_NAME}"`].join(
    "\n",
  );
}

/** The two fields LobeHub asks for; it runs in the browser, so the token itself goes into the header. */
export function toLobeHubMcpFields(serverUrl: string, token: string | null): string {
  return [`URL: ${serverUrl}`, `Authorization: Bearer ${token ?? MCP_TOKEN_PLACEHOLDER}`].join("\n");
}

export function toHarnessMcpConfig(harness: McpHarness, serverUrl: string, token: string | null): string {
  switch (harness) {
    case "claudeCode":
      return toClaudeCodeMcpConfig(serverUrl);
    case "cursor":
      return toCursorMcpConfig(serverUrl);
    case "codex":
      return toCodexMcpConfig(serverUrl);
    case "lobeHub":
      return toLobeHubMcpFields(serverUrl, token);
  }
}

/** A one-line command that keeps the token in the environment across new terminals. */
export function toTokenEnvCommand(shell: TokenShell, token: string | null): string {
  const value = token ?? MCP_TOKEN_PLACEHOLDER;
  if (shell === "windows") return `setx ${MCP_TOKEN_ENV_NAME} "${value}"`;
  return `echo 'export ${MCP_TOKEN_ENV_NAME}="${value}"' >> ~/.zshrc && source ~/.zshrc`;
}
