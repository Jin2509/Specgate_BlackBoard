// Starts the MCP server for end-to-end tests, pointed at the throwaway e2e backend.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const mcpDir = process.env.E2E_MCP_DIR;
const port = process.env.E2E_MCP_PORT;
if (!mcpDir || !port) {
  console.error("start-mcp: E2E_MCP_DIR and E2E_MCP_PORT must be set by playwright.config.ts.");
  process.exit(1);
}

function toPython() {
  if (process.env.E2E_MCP_PYTHON) return process.env.E2E_MCP_PYTHON;
  const venvPython =
    process.platform === "win32"
      ? path.join(mcpDir, ".venv", "Scripts", "python.exe")
      : path.join(mcpDir, ".venv", "bin", "python");
  return existsSync(venvPython) ? venvPython : "python";
}

const server = spawn(toPython(), ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", port], {
  cwd: mcpDir,
  stdio: "inherit",
  env: process.env,
});
const stop = () => server.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => process.exit(code ?? 0));
