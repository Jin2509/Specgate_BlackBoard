// Lists the four setup steps as numbered tabs that say which one is current, which are done and which come next.
import { format, t } from "@/lib/i18n";
import { cn } from "@/utils/cn";

import { MCP_SETUP_STEPS, isStepDone, toStepNumber, type McpGuidePosition, type McpSetupStep } from "../utils/mcp-setup-step";

type StepState = "current" | "done" | "upcoming";

const STATE_CLASSES: Record<StepState, { item: string; number: string; title: string }> = {
  current: {
    item: "border-primary bg-card shadow-xs",
    number: "bg-primary text-primary-foreground",
    title: "text-foreground",
  },
  done: { item: "border-border bg-card", number: "bg-foreground text-background", title: "text-foreground" },
  upcoming: { item: "border-dashed border-border", number: "bg-muted text-subtle", title: "text-muted-foreground" },
};

const STATE_LABELS: Record<StepState, string> = {
  current: t.mcpGuide.stepCurrent,
  done: t.mcpGuide.stepDone,
  upcoming: t.mcpGuide.stepUpcoming,
};

function toStepState(step: McpSetupStep, position: McpGuidePosition): StepState {
  if (step === position) return "current";
  return isStepDone(step, position) ? "done" : "upcoming";
}

export function McpStepper({
  position,
  onSelectStep,
}: {
  position: McpGuidePosition;
  onSelectStep: (step: McpSetupStep) => void;
}) {
  return (
    <ol aria-label={t.mcpGuide.progressLabel} className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
      {MCP_SETUP_STEPS.map((step) => {
        const state = toStepState(step, position);
        const classes = STATE_CLASSES[state];
        const number = toStepNumber(step);
        return (
          <li key={step}>
            <button
              type="button"
              onClick={() => onSelectStep(step)}
              aria-current={state === "current" ? "step" : undefined}
              aria-label={format(t.mcpGuide.goToStep, { number, title: t.mcpGuide.steps[step].title })}
              className={cn(
                "flex h-full w-full items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                classes.item,
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "tabular inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  classes.number,
                )}
              >
                {number}
              </span>
              <span className="min-w-0 leading-tight">
                <span className={cn("block text-[0.8125rem] font-semibold", classes.title)}>{t.mcpGuide.steps[step].title}</span>
                <span className="mt-0.5 block text-xs text-subtle">{STATE_LABELS[state]}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
