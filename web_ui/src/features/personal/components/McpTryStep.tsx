// Offers sample questions to send the agent, what it can and cannot reach, and fixes for common connection errors.
import { CopyButton } from "@/components/CopyButton";
import { t } from "@/lib/i18n";

import { McpSubStep } from "./McpSubStep";

export function McpTryStep() {
  return (
    <>
      <McpSubStep number={1} title={t.mcpGuide.samplePromptsLabel}>
        <ul className="grid gap-1.5">
          {t.mcpGuide.samplePrompts.map((prompt) => (
            <li
              key={prompt}
              className="flex items-center gap-2 rounded-md border border-border bg-muted px-3 py-2 text-[0.8125rem] text-foreground"
            >
              <span className="min-w-0 flex-1 leading-snug">{prompt}</span>
              <CopyButton text={prompt} isIconShown={false} />
            </li>
          ))}
        </ul>
      </McpSubStep>
      <McpSubStep number={2} title={t.mcpGuide.checkTitle}>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{t.mcpGuide.checkText}</p>
      </McpSubStep>

      <div className="grid gap-3 border-t border-border pt-4 @xl:grid-cols-2">
        <ReachList title={t.mcpGuide.canReadLabel} entries={t.mcpGuide.canRead} />
        <ReachList title={t.mcpGuide.cannotLabel} entries={t.mcpGuide.cannot} />
      </div>

      <details className="rounded-lg border border-border px-4 py-3">
        <summary className="cursor-pointer text-[0.8125rem] font-semibold text-foreground">
          {t.mcpGuide.troubleshootTitle}
        </summary>
        <dl className="mt-3 grid gap-2">
          {t.mcpGuide.troubleshoot.map((problem) => (
            <div key={problem.code} className="flex items-start gap-3 text-[0.8125rem] leading-relaxed">
              <dt className="w-10 shrink-0 rounded bg-muted py-0.5 text-center font-mono text-xs text-foreground">
                {problem.code}
              </dt>
              <dd className="text-muted-foreground">{problem.text}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}

function ReachList({ title, entries }: { title: string; entries: readonly string[] }) {
  return (
    <div className="rounded-lg border border-border p-3.5">
      <p className="mb-2 text-[0.8125rem] font-semibold text-foreground">{title}</p>
      <ul className="grid list-disc gap-1 pl-4 text-[0.8125rem] leading-snug text-muted-foreground marker:text-subtle">
        {entries.map((entry) => (
          <li key={entry}>{entry}</li>
        ))}
      </ul>
    </div>
  );
}
