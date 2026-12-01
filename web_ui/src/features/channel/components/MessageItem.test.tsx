// Tests that the reply button on a channel message sets the reply target the composer reads.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { t } from "@/lib/i18n";
import type { Message } from "@/types/message";

import { MessageItem } from "./MessageItem";
import { getReplyTarget, setReplyTarget } from "../stores/reply-target-store";

const message: Message = {
  id: "m1",
  seq: 1,
  workspaceId: "w1",
  channelId: "c1",
  senderKind: "human",
  senderId: "lan",
  senderName: "Lan",
  at: "2026-12-01T09:00:00Z",
  body: [{ t: "text", v: "I propose Mongo" }],
  text: "I propose Mongo",
};

afterEach(() => setReplyTarget(null));

describe("MessageItem reply button", () => {
  it("should set the reply target to this message when pressed", () => {
    render(<MessageItem message={message} workspaceId="w1" viewerId="long" />);
    fireEvent.click(screen.getByRole("button", { name: t.channel.replyAction }));
    expect(getReplyTarget()).toEqual({ channelId: "c1", id: "m1", speaker: "Lan", text: "I propose Mongo" });
  });

  it("should not offer a reply button on system lines", () => {
    const { container } = render(
      <MessageItem
        message={{ ...message, senderKind: "system", senderName: "System", body: [] }}
        workspaceId="w1"
        viewerId="long"
      />,
    );
    expect(within(container).queryByRole("button", { name: t.channel.replyAction })).toBeNull();
  });
});
