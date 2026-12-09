"use client";
// Shows the freshly created token once, then walks through storing it in the environment and checking it stuck.
import { CopyButton } from "@/components/CopyButton";
import { SegmentedControl } from "@/components/SegmentedControl";
import { format, t } from "@/lib/i18n";

import type { CreatedTokenView } from "./AccessTokenForm";
import { CopyableSnippet } from "./CopyableSnippet";
import { McpSubStep } from "./McpSubStep";
import { TOKEN_SHELLS, toTokenCheckCommand, toTokenEnvCommand, type TokenShell } from "../utils/mcp-config";

const SHELL_OPTIONS = TOKEN_SHELLS.map((shell) => ({ value: shell, label: t.mcpGuide.shells[shell] }));

export function McpSaveTokenStep({
  created,
  shell,
  onShellChange,
}: {
  created: CreatedTokenView | null;
  shell: TokenShell;
  onShellChange: (shell: TokenShell) => void;
}) {
  return (
    <>
      {created ? (
        <div role="status" className="grid gap-2.5 rounded-lg border border-border bg-muted/50 p-4">
          <p className="text-sm font-semibold text-foreground">{format(t.accessTokens.created, { name: created.name })}</p>
          <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
            <code className="min-w-0 flex-1 font-mono text-sm break-all text-foreground" data-testid="access-token-value">
              {created.token}
            </code>
            <CopyButton text={created.token} isIconShown={false} />
          </div>
          <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{t.accessTokens.shownOnce}</p>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-4 py-3 text-[0.8125rem] leading-relaxed text-muted-foreground">
          {t.mcpGuide.noFreshToken}
        </p>
      )}

      <McpSubStep number={1} title={t.mcpGuide.shellLabel}>
        <SegmentedControl
          aria-label={t.mcpGuide.shellLabel}
          value={shell}
          onChange={onShellChange}
          options={SHELL_OPTIONS}
          className="inline-flex w-fit gap-0.5 p-0.5"
          itemClassName="px-3 py-1 text-[0.8125rem]"
        />
      </McpSubStep>
      <McpSubStep number={2} title={t.mcpGuide.openTerminalTitle}>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{t.mcpGuide.openTerminal[shell]}</p>
      </McpSubStep>
      <McpSubStep number={3} title={t.mcpGuide.commandLabel}>
        <CopyableSnippet
          label={t.mcpGuide.commandSnippetLabel}
          code={toTokenEnvCommand(shell, created?.token ?? null)}
          hint={t.mcpGuide.shellHints[shell]}
        />
      </McpSubStep>
      <McpSubStep number={4} title={t.mcpGuide.checkTokenTitle}>
        <CopyableSnippet
          label={t.mcpGuide.checkTokenLabel}
          code={toTokenCheckCommand(shell)}
          hint={t.mcpGuide.checkTokenHint}
          testId="mcp-token-check-command"
        />
      </McpSubStep>
    </>
  );
}
