// Tests which badge a channel name shows: mention over unread, live state over server state, none for the open channel.
import { describe, expect, it } from "vitest";

import { toChannelDot } from "./channel-dot";

const READ_CHANNEL = { id: "c1", unread: false, unreadCount: 0, mentioned: false };
const UNREAD_CHANNEL = { id: "c1", unread: true, unreadCount: 3, mentioned: false };
const MENTIONED_CHANNEL = { id: "c1", unread: true, unreadCount: 2, mentioned: true };

describe("toChannelDot", () => {
  it("should show no badge when the channel is read", () => {
    expect(toChannelDot(READ_CHANNEL, undefined, false)).toBeUndefined();
  });

  it("should show the unread count when there are unread messages", () => {
    expect(toChannelDot(UNREAD_CHANNEL, undefined, false)).toEqual({ kind: "unread", count: 3 });
  });

  it("should mark the badge when someone mentioned the viewer", () => {
    expect(toChannelDot(MENTIONED_CHANNEL, undefined, false)).toEqual({ kind: "mention", count: 2 });
  });

  it("should prefer the live state when the poll has answered", () => {
    expect(toChannelDot(READ_CHANNEL, [MENTIONED_CHANNEL], false)).toEqual({ kind: "mention", count: 2 });
    expect(toChannelDot(UNREAD_CHANNEL, [READ_CHANNEL], false)).toBeUndefined();
  });

  it("should never show a badge on the open channel", () => {
    expect(toChannelDot(MENTIONED_CHANNEL, [MENTIONED_CHANNEL], true)).toBeUndefined();
  });
});
