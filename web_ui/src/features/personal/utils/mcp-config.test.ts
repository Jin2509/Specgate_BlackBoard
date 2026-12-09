// Tests the harness configuration snippets and token commands for the MCP server.
import { describe, expect, it } from "vitest";

import {
  MCP_HARNESSES,
  toClaudeCodeAddCommand,
  toCodexMcpConfig,
  toCursorMcpConfig,
  toHarnessSetup,
  toLobeHubMcpFields,
  toTokenCheckCommand,
  toTokenEnvCommand,
} from "./mcp-config";

const SERVER_URL = "https://example.test/mcp";

describe("toClaudeCodeAddCommand", () => {
  it("should add the server for every project and read the token from the unix shell", () => {
    expect(toClaudeCodeAddCommand(SERVER_URL, "unix")).toBe(
      `claude mcp add --transport http --scope user specgate ${SERVER_URL} --header "Authorization: Bearer $SPECGATE_TOKEN"`,
    );
  });

  it("should read the token through the powershell env syntax on windows", () => {
    expect(toClaudeCodeAddCommand(SERVER_URL, "windows")).toContain('"Authorization: Bearer $env:SPECGATE_TOKEN"');
  });
});

describe("toCursorMcpConfig", () => {
  it("should read the token through the cursor env syntax", () => {
    const config = JSON.parse(toCursorMcpConfig(SERVER_URL));
    expect(config.mcpServers.specgate).toEqual({
      url: SERVER_URL,
      headers: { Authorization: "Bearer ${env:SPECGATE_TOKEN}" },
    });
  });
});

describe("toCodexMcpConfig", () => {
  it("should name the environment variable instead of the token", () => {
    expect(toCodexMcpConfig(SERVER_URL)).toBe(
      ["[mcp_servers.specgate]", `url = "${SERVER_URL}"`, 'bearer_token_env_var = "SPECGATE_TOKEN"'].join("\n"),
    );
  });
});

describe("toLobeHubMcpFields", () => {
  it("should fill in the fresh token when there is one", () => {
    expect(toLobeHubMcpFields(SERVER_URL, "sgt_abc")).toContain("Authorization: Bearer sgt_abc");
  });

  it("should show a placeholder when the token is no longer known", () => {
    expect(toLobeHubMcpFields(SERVER_URL, null)).toContain("Authorization: Bearer sgt_...");
  });
});

describe("toHarnessSetup", () => {
  it("should include the server address for every harness", () => {
    for (const harness of MCP_HARNESSES) {
      expect(toHarnessSetup({ harness, serverUrl: SERVER_URL, token: null, shell: "unix" })).toContain(SERVER_URL);
    }
  });

  it("should never put the token into a command or file-based configuration", () => {
    for (const harness of ["claudeCode", "cursor", "codex"] as const) {
      expect(toHarnessSetup({ harness, serverUrl: SERVER_URL, token: "sgt_secret", shell: "unix" })).not.toContain("sgt_secret");
    }
  });

  it("should follow the chosen shell for the claude code command", () => {
    expect(toHarnessSetup({ harness: "claudeCode", serverUrl: SERVER_URL, token: null, shell: "windows" })).toContain(
      "$env:SPECGATE_TOKEN",
    );
  });
});

describe("toTokenCheckCommand", () => {
  it("should print the variable on unix", () => {
    expect(toTokenCheckCommand("unix")).toBe("echo $SPECGATE_TOKEN");
  });

  it("should print the variable through the powershell env syntax on windows", () => {
    expect(toTokenCheckCommand("windows")).toBe("echo $env:SPECGATE_TOKEN");
  });
});

describe("toTokenEnvCommand", () => {
  it("should append an export line to the zsh profile on unix", () => {
    expect(toTokenEnvCommand("unix", "sgt_abc")).toBe(`echo 'export SPECGATE_TOKEN="sgt_abc"' >> ~/.zshrc && source ~/.zshrc`);
  });

  it("should use setx on windows", () => {
    expect(toTokenEnvCommand("windows", "sgt_abc")).toBe('setx SPECGATE_TOKEN "sgt_abc"');
  });

  it("should fall back to a placeholder when the token is unknown", () => {
    expect(toTokenEnvCommand("windows", null)).toBe('setx SPECGATE_TOKEN "sgt_..."');
  });
});
