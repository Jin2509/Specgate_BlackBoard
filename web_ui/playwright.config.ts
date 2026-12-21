// Configures Playwright: Chromium, HTML and JUnit reports, and a throwaway backend, MCP server and Next.js app per run.
import { defineConfig, devices, type PlaywrightTestConfig } from "@playwright/test";

import {
  BACKEND_DIR,
  BACKEND_PORT,
  BACKEND_URL,
  DATABASE_FILE,
  E2E_DATA_DIR,
  MAIL_OUTBOX_DIR,
  MCP_BASE_URL,
  MCP_DIR,
  MCP_PORT,
  WEB_PORT,
  WEB_URL,
  WRITE_MCP_PORT,
} from "./tests/e2e/support/e2e-environment";

const isCi = Boolean(process.env.CI);
const UI_FLOWS_PROJECT = "ui-flows";
const API_UNIT_CASES_PROJECT = "api-unit-cases";
const API_UNIT_CASES_FILES = /tests[\\/]e2e[\\/]lab2-unit-cases[\\/].*\.spec\.ts$/;

/** Projects named on the command line, in either `--project=name` or `--project name` form. */
function listRequestedProjects(args: string[]): string[] {
  return args.flatMap((arg, index) => {
    if (arg.startsWith("--project=")) return [arg.slice("--project=".length)];
    return arg === "--project" && args[index + 1] ? [args[index + 1]] : [];
  });
}

const requestedProjects = listRequestedProjects(process.argv);
// The API unit cases only talk to the backend, so running that project alone skips the MCP servers and the web app.
const needsBrowserServices =
  requestedProjects.length === 0 || requestedProjects.some((project) => project !== API_UNIT_CASES_PROJECT);
const SERVER_START_TIMEOUT_MS = 180_000;
const TEST_TIMEOUT_MS = 60_000;
const EXPECT_TIMEOUT_MS = 15_000;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: TEST_TIMEOUT_MS,
  expect: { timeout: EXPECT_TIMEOUT_MS },
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }], ["junit", { outputFile: "test-results/e2e-junit.xml" }]],
  use: {
    baseURL: WEB_URL,
    locale: "vi-VN",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: UI_FLOWS_PROJECT, testIgnore: API_UNIT_CASES_FILES, use: { ...devices["Desktop Chrome"] } },
    { name: API_UNIT_CASES_PROJECT, testMatch: API_UNIT_CASES_FILES },
  ],
  webServer: [
    {
      command: "node tests/e2e/support/start-backend.mjs",
      url: `${BACKEND_URL}/api/v1/health`,
      reuseExistingServer: !isCi,
      timeout: SERVER_START_TIMEOUT_MS,
      env: {
        E2E_BACKEND_DIR: BACKEND_DIR,
        E2E_DATA_DIR,
        E2E_BACKEND_PORT: String(BACKEND_PORT),
        DATABASE_URL: `sqlite:///${DATABASE_FILE.replaceAll("\\", "/")}`,
        SECRET_KEY: "e2e-only-secret-key",
        LLM_FAKE: "true",
        AUTH_DEV_LOGIN: "true",
        MAIL_OUTBOX_DIR,
        SMTP_HOST: "",
        // The 60-second resend wait has a backend unit test; e2e scenarios ask for codes back to back.
        EMAIL_CODE_RESEND_SECONDS: "0",
        // Overdue tasks are announced within this delay, so a deadline a few seconds away is seen quickly.
        TASK_DEADLINE_CHECK_S: "1",
        CORS_ORIGINS: JSON.stringify([WEB_URL]),
        FRONTEND_URL: WEB_URL,
        PUBLIC_API_URL: BACKEND_URL,
      },
    },
    ...(needsBrowserServices ? browserServices() : []),
  ],
});

type WebServerConfig = Extract<NonNullable<PlaywrightTestConfig["webServer"]>, unknown[]>[number];

function browserServices(): WebServerConfig[] {
  return [
    {
      command: "node tests/e2e/support/start-mcp.mjs",
      url: `${MCP_BASE_URL}/health`,
      reuseExistingServer: !isCi,
      timeout: SERVER_START_TIMEOUT_MS,
      env: {
        E2E_MCP_DIR: MCP_DIR,
        E2E_MCP_PORT: String(MCP_PORT),
        MCP_BACKEND_URL: BACKEND_URL,
        MCP_ALLOWED_HOSTS: `127.0.0.1:${MCP_PORT},localhost:${MCP_PORT}`,
        MCP_PUBLIC_URL: `${MCP_BASE_URL}/mcp`,
        MCP_LOG_LEVEL: "warning",
        PYTHONUTF8: "1",
      },
    },
    {
      // Same server with the optional write tools on, so a case can prove a slash command is refused (UC19-14).
      command: "node tests/e2e/support/start-mcp.mjs",
      url: `http://127.0.0.1:${WRITE_MCP_PORT}/health`,
      reuseExistingServer: !isCi,
      timeout: SERVER_START_TIMEOUT_MS,
      env: {
        E2E_MCP_DIR: MCP_DIR,
        E2E_MCP_PORT: String(WRITE_MCP_PORT),
        MCP_BACKEND_URL: BACKEND_URL,
        MCP_ALLOWED_HOSTS: `127.0.0.1:${WRITE_MCP_PORT},localhost:${WRITE_MCP_PORT}`,
        MCP_PUBLIC_URL: `http://127.0.0.1:${WRITE_MCP_PORT}/mcp`,
        MCP_WRITE_TOOLS: "true",
        MCP_LOG_LEVEL: "warning",
        PYTHONUTF8: "1",
      },
    },
    {
      command: process.env.E2E_WEB_COMMAND ?? `pnpm exec next dev -p ${WEB_PORT}`,
      url: WEB_URL + "/login",
      reuseExistingServer: !isCi,
      timeout: SERVER_START_TIMEOUT_MS,
      env: { BACKEND_URL, SPECGATE_BACKEND_URL: BACKEND_URL, PORT: String(WEB_PORT) },
    },
  ];
}
