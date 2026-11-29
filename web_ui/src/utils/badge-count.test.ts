// Tests how unread counts are shortened for badges.
import { describe, expect, it } from "vitest";

import { toBadgeCount } from "./badge-count";

describe("toBadgeCount", () => {
  it("should show the count when it fits", () => {
    expect(toBadgeCount(7)).toBe("7");
  });

  it("should cap the count at 99+", () => {
    expect(toBadgeCount(200)).toBe("99+");
  });
});
