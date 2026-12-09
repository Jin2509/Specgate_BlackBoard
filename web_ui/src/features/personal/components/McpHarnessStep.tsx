"use client";
// Lets the person pick their coding tool, then shows how to add SpecGate to it, restart it and see that it connected.
import { useState } from "react";

import { CopyButton } from "@/components/CopyButton";
import { SegmentedControl } from "@/components/SegmentedControl";
import { t } from "@/lib/i18n";

import { CopyableSnippet } from "./CopyableSnippet";
import { McpSubStep } from "./McpSubStep";
import { MCP_HARNESSES, toHarnessSetup, type McpHarness, type TokenShell } from "../utils/mcp-config";

const HARNESS_OPTIONS = MCP_HARNESSES.map((harness) => ({ value: harness, label: t.mcpGuide.harnesses[harness] }));

export function McpHarnessStep({ serverUrl, token, shell }: { serverUrl: string; token: string | null; shell: TokenShell }) {
  const [harness, setHarness] = useState<McpHarness>("claudeCode");

  return (
    <>
      <McpSubStep number={1} title={t.mcpGuide.harnessLabel}>
        <SegmentedControl
          aria-label={t.mcpGuide.harnessLabel}
          value={harness}
          onChange={setHarness}
          options={HARNESS_OPTIONS}
          className="inline-flex w-fit flex-wrap gap-0.5 p-0.5"
          itemClassName="px-3 py-1 text-[0.8125rem]"
        />
      </McpSubStep>
      <McpSubStep number={2} title={t.mcpGuide.harnessActionTitles[harness]}>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{t.mcpGuide.harnessWhere[harness]}</p>
        <CopyableSnippet
          label={`${t.mcpGuide.harnessSnippetLabels[harness]} · ${t.mcpGuide.harnesses[harness]}`}
          code={toHarnessSetup({ harness, serverUrl, token, shell })}
          testId="mcp-harness-setup"
        />
      </McpSubStep>
      <McpSubStep number={3} title={t.mcpGuide.restartTitle}>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{t.mcpGuide.restartHints[harness]}</p>
      </McpSubStep>
      <McpSubStep number={4} title={t.mcpGuide.verifyTitle}>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{t.mcpGuide.verifyHints[harness]}</p>
      </McpSubStep>
      <div className="grid gap-1.5 border-t border-border pt-4">
        <p className="text-xs font-semibold text-subtle">{t.accessTokens.serverAddress}</p>
        <div className="flex items-center gap-2 rounded-md border border-border bg-muted px-3 py-2">
          <code className="min-w-0 flex-1 font-mono text-sm break-all text-foreground">{serverUrl}</code>
          <CopyButton text={serverUrl} isIconShown={false} />
        </div>
      </div>
    </>
  );
}
