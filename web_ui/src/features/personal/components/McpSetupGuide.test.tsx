// Tests that the MCP setup guide carries the chosen computer from saving the token to connecting the tool.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";

import { McpSetupGuide } from "./McpSetupGuide";

vi.mock("../api/access-token-actions", () => ({ createAccessToken: vi.fn() }));

const SERVER_URL = "http://127.0.0.1:8080/mcp";

function goToStep(number: number, step: keyof typeof t.mcpGuide.steps) {
  fireEvent.click(
    screen.getByRole("button", { name: format(t.mcpGuide.goToStep, { number, title: t.mcpGuide.steps[step].title }) }),
  );
}

describe("McpSetupGuide", () => {
  afterEach(cleanup);

  it("should start at connecting the tool with the unix claude code command when a token already exists", () => {
    render(<McpSetupGuide serverUrl={SERVER_URL} hasLiveToken />);

    expect(screen.getByTestId("mcp-harness-setup").textContent).toBe(
      `claude mcp add --transport http --scope user specgate ${SERVER_URL} --header "Authorization: Bearer $SPECGATE_TOKEN"`,
    );
    expect(screen.getByText(t.mcpGuide.verifyHints.claudeCode)).toBeTruthy();
  });

  it("should show the check command and use powershell syntax after choosing windows", () => {
    render(<McpSetupGuide serverUrl={SERVER_URL} hasLiveToken />);

    goToStep(2, "saveToken");
    fireEvent.click(screen.getByRole("button", { name: t.mcpGuide.shells.windows }));
    expect(screen.getByTestId("mcp-token-check-command").textContent).toBe("echo $env:SPECGATE_TOKEN");
    expect(screen.getByText(t.mcpGuide.openTerminal.windows)).toBeTruthy();

    goToStep(3, "connectHarness");
    expect(screen.getByTestId("mcp-harness-setup").textContent).toContain("$env:SPECGATE_TOKEN");
  });
});
