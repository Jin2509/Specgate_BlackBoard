// Tests the step order and starting point of the MCP setup guide.
import { describe, expect, it } from "vitest";

import { isStepDone, toNextPosition, toPreviousStep, toStartStep, toStepNumber } from "./mcp-setup-step";

describe("toStartStep", () => {
  it("should start at token creation when the person has no live token", () => {
    expect(toStartStep(false)).toBe("createToken");
  });

  it("should start at connecting the harness when a live token exists", () => {
    expect(toStartStep(true)).toBe("connectHarness");
  });
});

describe("toNextPosition", () => {
  it("should move to the following step", () => {
    expect(toNextPosition("createToken")).toBe("saveToken");
  });

  it("should finish after the last step", () => {
    expect(toNextPosition("tryIt")).toBe("done");
  });
});

describe("toPreviousStep", () => {
  it("should move back one step", () => {
    expect(toPreviousStep("connectHarness")).toBe("saveToken");
  });

  it("should stay on the first step", () => {
    expect(toPreviousStep("createToken")).toBe("createToken");
  });
});

describe("toStepNumber", () => {
  it("should count steps from one", () => {
    expect(toStepNumber("createToken")).toBe(1);
    expect(toStepNumber("tryIt")).toBe(4);
  });
});

describe("isStepDone", () => {
  it("should mark only the steps before the current one as done", () => {
    expect(isStepDone("createToken", "connectHarness")).toBe(true);
    expect(isStepDone("connectHarness", "connectHarness")).toBe(false);
    expect(isStepDone("tryIt", "connectHarness")).toBe(false);
  });

  it("should mark every step as done once the guide is finished", () => {
    expect(isStepDone("tryIt", "done")).toBe(true);
  });
});
