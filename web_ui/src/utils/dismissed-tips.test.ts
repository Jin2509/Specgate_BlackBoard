// Tests reading and writing the list of dismissed mascot tips.
import { describe, expect, it } from "vitest";

import { toDismissedTipIds, toDismissedTipsCookieValue } from "./dismissed-tips";

describe("dismissed tips", () => {
  it("should read back the tips written to the cookie", () => {
    expect([...toDismissedTipIds(toDismissedTipsCookieValue(["channel", "explore"]))]).toEqual(["channel", "explore"]);
  });

  it("should ignore unknown tip names", () => {
    expect([...toDismissedTipIds("channel.removedTip")]).toEqual(["channel"]);
  });

  it("should treat a missing cookie as nothing dismissed", () => {
    expect(toDismissedTipIds(undefined).size).toBe(0);
  });

  it("should write each tip once", () => {
    expect(toDismissedTipsCookieValue(["channel", "channel"])).toBe("channel");
  });
});
