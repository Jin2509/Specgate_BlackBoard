// Tests setting and clearing the reply target that the channel composer reads.
import { afterEach, describe, expect, it } from "vitest";

import { getReplyTarget, setReplyTarget } from "./reply-target-store";

afterEach(() => setReplyTarget(null));

describe("reply target store", () => {
  it("should keep the message the viewer replies to", () => {
    setReplyTarget({ channelId: "c1", id: "m1", speaker: "Lan", text: "Proposing Mongo" });
    expect(getReplyTarget()).toEqual({ channelId: "c1", id: "m1", speaker: "Lan", text: "Proposing Mongo" });
  });

  it("should clear the target when set to null", () => {
    setReplyTarget({ channelId: "c1", id: "m1", speaker: "Lan", text: "x" });
    setReplyTarget(null);
    expect(getReplyTarget()).toBeNull();
  });
});
