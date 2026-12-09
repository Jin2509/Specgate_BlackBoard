// Builds the harness configuration snippets and shell commands that point a harness at the SpecGate MCP server.
export const MCP_TOKEN_ENV_NAME = "SPECGATE_TOKEN";
export const MCP_TOKEN_PLACEHOLDER = "sgt_...";

export const MCP_HARNESSES = ["claudeCode", "cursor", "codex", "lobeHub"] as const;
export type McpHarness = (typeof MCP_HARNESSES)[number];

export const TOKEN_SHELLS = ["unix", "windows"] as const;
export type TokenShell = (typeof TOKEN_SHELLS)[number];

const MCP_SERVER_NAME = "specgate";

/** The shell's way of reading the token variable, so a pasted command never carries the token itself. */
function toTokenVariable(shell: TokenShell): string {
  return shell === "windows" ? `$env:${MCP_TOKEN_ENV_NAME}` : `$${MCP_TOKEN_ENV_NAME}`;
}

/** A one-line `claude mcp add` for every project on this computer; the shell fills in the token when it runs. */
export function toClaudeCodeAddCommand(serverUrl: string, shell: TokenShell): string {
  return `claude mcp add --transport http --scope user ${MCP_SERVER_NAME} ${serverUrl} --header "Authorization: Bearer ${toTokenVariable(shell)}"`;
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

export interface HarnessSetupOptions {
  harness: McpHarness;
  serverUrl: string;
  token: string | null;
  shell: TokenShell;
}

/** The command or configuration a person copies to add SpecGate to the chosen harness. */
export function toHarnessSetup({ harness, serverUrl, token, shell }: HarnessSetupOptions): string {
  switch (harness) {
    case "claudeCode":
      return toClaudeCodeAddCommand(serverUrl, shell);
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

/** Prints the saved token in a new terminal, so a blank line shows the save did not take. */
export function toTokenCheckCommand(shell: TokenShell): string {
  return `echo ${toTokenVariable(shell)}`;
}
