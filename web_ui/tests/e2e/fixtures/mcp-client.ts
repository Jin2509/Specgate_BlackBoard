// Talks to the MCP server over Streamable HTTP the way a coding harness does: initialize, list tools, call tools.
import type { APIRequestContext, APIResponse } from "@playwright/test";

import { MCP_URL } from "../support/e2e-environment";

const PROTOCOL_VERSION = "2025-06-18";
const SESSION_HEADER = "mcp-session-id";

interface JsonRpcResponse {
  id?: number;
  result?: unknown;
  error?: { code: number; message: string };
}

export interface ToolResult {
  isError: boolean;
  text: string;
  /** The tool's text parsed as JSON, or null when it is plain text (an error sentence). */
  json: Record<string, unknown> | null;
}

/** Read a JSON-RPC answer that comes back either as plain JSON or as one event of a short SSE stream. */
async function toJsonRpc(response: APIResponse): Promise<JsonRpcResponse> {
  const body = await response.text();
  if (!(response.headers()["content-type"] ?? "").includes("text/event-stream")) return JSON.parse(body) as JsonRpcResponse;
  const events = body
    .split(/\r?\n/)
    .filter((line) => line.startsWith("data:"))
    .map((line) => JSON.parse(line.slice("data:".length).trim()) as JsonRpcResponse);
  const answer = events.find((event) => event.id !== undefined);
  if (!answer) throw new Error(`No JSON-RPC answer in the stream: ${body}`);
  return answer;
}

export class McpClient {
  private sessionId = "";
  private nextId = 1;

  constructor(
    private readonly request: APIRequestContext,
    private readonly token: string | null,
    private readonly url: string = MCP_URL,
  ) {}

  private headers(): Record<string, string> {
    return {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "Mcp-Protocol-Version": PROTOCOL_VERSION,
      ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      ...(this.sessionId ? { "Mcp-Session-Id": this.sessionId } : {}),
    };
  }

  /** Send one raw JSON-RPC request and return the HTTP response, for checks on the transport itself. */
  async post(method: string, params: unknown = {}): Promise<APIResponse> {
    const id = this.nextId++;
    return this.request.post(this.url, { headers: this.headers(), data: { jsonrpc: "2.0", id, method, params } });
  }

  async initialize(): Promise<void> {
    const response = await this.post("initialize", {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: "specgate-e2e", version: "1.0.0" },
    });
    if (!response.ok()) throw new Error(`initialize failed: ${response.status()} ${await response.text()}`);
    this.sessionId = response.headers()[SESSION_HEADER] ?? "";
    await this.request.post(this.url, {
      headers: this.headers(),
      data: { jsonrpc: "2.0", method: "notifications/initialized" },
    });
  }

  async listTools(): Promise<string[]> {
    const answer = await toJsonRpc(await this.post("tools/list"));
    return ((answer.result as { tools: Array<{ name: string }> }).tools ?? []).map((tool) => tool.name);
  }

  async callTool(name: string, args: Record<string, unknown> = {}): Promise<ToolResult> {
    const answer = await toJsonRpc(await this.post("tools/call", { name, arguments: args }));
    if (answer.error) return { isError: true, text: answer.error.message, json: null };
    const result = answer.result as { isError?: boolean; content: Array<{ type: string; text?: string }> };
    const text = result.content.map((part) => part.text ?? "").join("\n");
    let json: Record<string, unknown> | null = null;
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      // A refusal is a plain sentence, not JSON; callers then read `text`.
    }
    return { isError: Boolean(result.isError), text, json };
  }
}

/** Open a session for one caller, as a harness configured with that person's token does. */
export async function connectMcp(request: APIRequestContext, token: string | null, url: string = MCP_URL): Promise<McpClient> {
  const client = new McpClient(request, token, url);
  await client.initialize();
  return client;
}
