// Tests the channel order computed after a drag and drop.
import { describe, expect, it } from "vitest";

import { toMovedOrder } from "./channel-order";

describe("toMovedOrder", () => {
  it("should move a channel down to the target's place", () => {
    expect(toMovedOrder(["a", "b", "c"], "a", "c")).toEqual(["b", "c", "a"]);
  });

  it("should move a channel up to the target's place", () => {
    expect(toMovedOrder(["a", "b", "c"], "c", "a")).toEqual(["c", "a", "b"]);
  });

  it("should keep the order when a channel is dropped on itself", () => {
    expect(toMovedOrder(["a", "b"], "b", "b")).toEqual(["a", "b"]);
  });

  it("should keep the order when an id is unknown", () => {
    expect(toMovedOrder(["a", "b"], "x", "a")).toEqual(["a", "b"]);
  });
});
