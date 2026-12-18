// Tests that a channel offers exactly the channel commands of the flow.
import { describe, expect, it } from "vitest";

import { COMMANDS, isIdeaCommand } from "./commands";

describe("COMMANDS", () => {
  it("should list the channel commands in menu order", () => {
    const names = COMMANDS.map((command) => command.name);
    expect(names).toEqual(["/idea", "/note", "/pin", "/decide", "/summarize", "/brief", "/task", "/help"]);
  });
});

describe("isIdeaCommand", () => {
  it("should flag only the sends that put a new idea on the board", () => {
    expect(isIdeaCommand("/idea Use Z3", false)).toBe(true);
    expect(isIdeaCommand("/pin", true)).toBe(true);
    expect(isIdeaCommand("/idea", false)).toBe(false);
    expect(isIdeaCommand("/pin", false)).toBe(false);
    expect(isIdeaCommand("/note Deadline", false)).toBe(false);
  });
});
