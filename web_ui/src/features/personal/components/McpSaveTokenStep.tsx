"use client";
// Shows the freshly created token once and the shell command that stores it in the environment.
import { useState } from "react";

import { CopyButton } from "@/components/CopyButton";
import { SegmentedControl } from "@/components/SegmentedControl";
import { format, t } from "@/lib/i18n";

import type { CreatedTokenView } from "./AccessTokenForm";
import { CopyableSnippet } from "./CopyableSnippet";
import { McpSubStep } from "./McpSubStep";
import { TOKEN_SHELLS, toTokenEnvCommand, type TokenShell } from "../utils/mcp-config";

const SHELL_OPTIONS = TOKEN_SHELLS.map((shell) => ({ value: shell, label: t.mcpGuide.shells[shell] }));

function toDefaultShell(): TokenShell {
  if (typeof navigator === "undefined") return "unix";
  return /windows/i.test(navigator.userAgent) ? "windows" : "unix";
}

export function McpSaveTokenStep({ created }: { created: CreatedTokenView | null }) {
  const [shell, setShell] = useState<TokenShell>(toDefaultShell);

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
          onChange={setShell}
          options={SHELL_OPTIONS}
          className="inline-flex w-fit gap-0.5 p-0.5"
          itemClassName="px-3 py-1 text-[0.8125rem]"
        />
      </McpSubStep>
      <McpSubStep number={2} title={t.mcpGuide.commandLabel}>
        <CopyableSnippet
          label={t.mcpGuide.commandSnippetLabel}
          code={toTokenEnvCommand(shell, created?.token ?? null)}
          hint={t.mcpGuide.shellHints[shell]}
        />
      </McpSubStep>
    </>
  );
}
