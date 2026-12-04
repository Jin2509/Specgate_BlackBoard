// Starts a throwaway backend for end-to-end tests on a fresh SQLite file with the fake agent and the mail outbox.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const backendDir = process.env.E2E_BACKEND_DIR;
const dataDir = process.env.E2E_DATA_DIR;
const port = process.env.E2E_BACKEND_PORT;
if (!backendDir || !dataDir || !port) {
  console.error("start-backend: E2E_BACKEND_DIR, E2E_DATA_DIR and E2E_BACKEND_PORT must be set by playwright.config.ts.");
  process.exit(1);
}

function toPython() {
  if (process.env.E2E_PYTHON) return process.env.E2E_PYTHON;
  const venvPython =
    process.platform === "win32"
      ? path.join(backendDir, ".venv", "Scripts", "python.exe")
      : path.join(backendDir, ".venv", "bin", "python");
  return existsSync(venvPython) ? venvPython : "python";
}

rmSync(dataDir, { recursive: true, force: true });
mkdirSync(dataDir, { recursive: true });

const server = spawn(toPython(), ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", port], {
  cwd: backendDir,
  stdio: "inherit",
  env: process.env,
});
const stop = () => server.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => process.exit(code ?? 0));
