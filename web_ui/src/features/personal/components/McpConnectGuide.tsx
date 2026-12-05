// Shows the MCP server address and a ready-to-paste harness configuration that reads the token from the environment.
import { CopyButton } from "@/components/CopyButton";
import { format, t } from "@/lib/i18n";

import { MCP_TOKEN_ENV_NAME, toClaudeCodeMcpConfig } from "../utils/mcp-config";

export function McpConnectGuide({ serverUrl }: { serverUrl: string }) {
  const claudeCodeConfig = toClaudeCodeMcpConfig(serverUrl);

  return (
    <div className="grid gap-4 rounded-lg border border-border bg-card p-4">
      <div className="grid gap-1.5">
        <p className="text-[0.8125rem] font-semibold text-muted-foreground">{t.accessTokens.serverAddress}</p>
        <div className="flex items-center gap-2 rounded-md bg-muted px-3 py-2">
          <code className="min-w-0 flex-1 font-mono text-sm break-all text-foreground">{serverUrl}</code>
          <CopyButton text={serverUrl} />
        </div>
      </div>
      <div className="grid gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[0.8125rem] font-semibold text-muted-foreground">{t.accessTokens.claudeCodeConfig}</p>
          <CopyButton text={claudeCodeConfig} />
        </div>
        <pre className="overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs leading-relaxed text-foreground">
          {claudeCodeConfig}
        </pre>
        <p className="text-xs leading-relaxed text-subtle">{format(t.accessTokens.envHint, { env: MCP_TOKEN_ENV_NAME })}</p>
      </div>
    </div>
  );
}
