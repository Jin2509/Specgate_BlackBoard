// Tests that the reply button on a channel message sets the reply target the composer reads.
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/i18n";
import type { Message } from "@/types/message";

import { MessageItem } from "./MessageItem";
import { deleteMessage, updateMessage } from "../api/channel-actions";
import { getReplyTarget, setReplyTarget } from "../stores/reply-target-store";

vi.mock("../api/channel-actions", () => ({
  deleteMessage: vi.fn(async () => ({ ok: true })),
  updateMessage: vi.fn(async () => ({ ok: true })),
}));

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

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  setReplyTarget(null);
});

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

describe("MessageItem Markdown", () => {
  function renderText(text: string, body: Message["body"] = [{ t: "text", v: text }]) {
    return render(<MessageItem message={{ ...message, text, body }} workspaceId="w1" viewerId="long" />).container;
  }

  it("should render bold, italic and lists instead of their symbols", () => {
    const container = renderText("**bold** and *italic*\n\n- first\n- second");
    expect(container.querySelector("strong")?.textContent).toBe("bold");
    expect(container.querySelector("em")?.textContent).toBe("italic");
    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(container.textContent).not.toContain("**");
  });

  it("should keep a mention styled inside a Markdown message", () => {
    const container = renderText("**Ask** @Lan", [
      { t: "text", v: "**Ask** " },
      { t: "mention", v: "Lan" },
    ]);
    expect(within(container).getByText("@Lan").tagName).toBe("SPAN");
  });

  it("should show raw HTML as text rather than run it", () => {
    const container = renderText('<img src="x" onerror="alert(1)">');
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("MessageItem edit and delete", () => {
  function renderAs(viewerId: string, changes: Partial<Message> = {}) {
    render(<MessageItem message={{ ...message, ...changes }} workspaceId="w1" viewerId={viewerId} />);
  }

  it("should offer edit and delete only to the sender", () => {
    renderAs("long");
    expect(screen.queryByRole("button", { name: t.channel.editMessage })).toBeNull();
    expect(screen.queryByRole("button", { name: t.channel.deleteMessage })).toBeNull();
  });

  it("should save the rewritten words when Enter is pressed", async () => {
    renderAs("lan");
    fireEvent.click(screen.getByRole("button", { name: t.channel.editMessage }));
    const editor = screen.getByRole("textbox", { name: t.channel.editMessageLabel });
    fireEvent.change(editor, { target: { value: "I propose Postgres" } });
    fireEvent.keyDown(editor, { key: "Enter" });
    await waitFor(() => expect(updateMessage).toHaveBeenCalledWith(expect.objectContaining({ id: "m1" }), "I propose Postgres"));
    await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
  });

  it("should delete only after the confirmation", async () => {
    renderAs("lan");
    fireEvent.click(screen.getByRole("button", { name: t.channel.deleteMessage }));
    expect(deleteMessage).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: t.channel.deleteMessage }));
    await waitFor(() => expect(deleteMessage).toHaveBeenCalledWith(expect.objectContaining({ id: "m1" })));
  });

  it("should not offer edit for a message that ran a command", () => {
    renderAs("lan", { text: "/note bring snacks", body: [{ t: "command", v: "/note" }] });
    expect(screen.queryByRole("button", { name: t.channel.editMessage })).toBeNull();
    expect(screen.getByRole("button", { name: t.channel.deleteMessage })).toBeTruthy();
  });

  it("should show a placeholder and no actions for a deleted message", () => {
    renderAs("lan", { isDeleted: true, text: "", body: [] });
    expect(screen.getByText(t.channel.deletedMessage)).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
