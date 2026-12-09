// Orders the steps of the MCP setup guide and picks where a visitor starts.
export const MCP_SETUP_STEPS = ["createToken", "saveToken", "connectHarness", "tryIt"] as const;
export type McpSetupStep = (typeof MCP_SETUP_STEPS)[number];

/** The guide position: one of the steps, or finished once the visitor has tried a question. */
export type McpGuidePosition = McpSetupStep | "done";

/** Someone who already holds a live token skips straight to wiring up their harness. */
export function toStartStep(hasLiveToken: boolean): McpSetupStep {
  return hasLiveToken ? "connectHarness" : "createToken";
}

export function toStepNumber(step: McpSetupStep): number {
  return MCP_SETUP_STEPS.indexOf(step) + 1;
}

export function toNextPosition(step: McpSetupStep): McpGuidePosition {
  return MCP_SETUP_STEPS[MCP_SETUP_STEPS.indexOf(step) + 1] ?? "done";
}

export function toPreviousStep(step: McpSetupStep): McpSetupStep {
  return MCP_SETUP_STEPS[Math.max(MCP_SETUP_STEPS.indexOf(step) - 1, 0)];
}

/** A step counts as done once the guide has moved past it. */
export function isStepDone(step: McpSetupStep, position: McpGuidePosition): boolean {
  if (position === "done") return true;
  return MCP_SETUP_STEPS.indexOf(step) < MCP_SETUP_STEPS.indexOf(position);
}
