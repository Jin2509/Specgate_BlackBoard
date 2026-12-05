// Tests the Claude Code configuration snippet for the MCP server.
import { describe, expect, it } from "vitest";

import { toClaudeCodeMcpConfig } from "./mcp-config";

describe("toClaudeCodeMcpConfig", () => {
  it("should point at the server and read the token from the environment", () => {
    const config = JSON.parse(toClaudeCodeMcpConfig("https://example.test/mcp"));
    expect(config.mcpServers.specgate).toEqual({
      type: "http",
      url: "https://example.test/mcp",
      headers: { Authorization: "Bearer ${SPECGATE_TOKEN}" },
    });
  });
});
