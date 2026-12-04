// Defines the ports, URLs and folders shared by the Playwright config, the backend launcher and the fixtures.
import path from "node:path";

const WEB_ROOT = path.resolve(__dirname, "..", "..", "..");

export const BACKEND_DIR = path.resolve(WEB_ROOT, "..", "backend");
export const MCP_DIR = path.resolve(WEB_ROOT, "..", "mcp_server");
export const E2E_DATA_DIR = path.join(BACKEND_DIR, "data", "e2e");
export const MAIL_OUTBOX_DIR = path.join(E2E_DATA_DIR, "mail-outbox");
export const DATABASE_FILE = path.join(E2E_DATA_DIR, "specgate-e2e.db");

export const BACKEND_PORT = 8010;
export const WEB_PORT = 3100;
export const MCP_PORT = 8090;
export const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;
export const WEB_URL = `http://localhost:${WEB_PORT}`;
export const API_URL = `${BACKEND_URL}/api/v1`;
export const MCP_BASE_URL = `http://127.0.0.1:${MCP_PORT}`;
export const MCP_URL = `${MCP_BASE_URL}/mcp`;
