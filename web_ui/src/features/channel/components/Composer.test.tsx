// Tests that the channel composer sends on Enter and keeps Shift+Enter for a new line.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/i18n";

import { Composer } from "./Composer";

vi.mock("../api/channel-actions", () => ({ createMessage: vi.fn(async () => ({})) }));
vi.mock("./ChannelDocumentButton", () => ({ ChannelDocumentButton: () => null }));
vi.mock("./HighlightPicker", () => ({ HighlightPicker: () => null }));
vi.mock("@/hooks/use-query-param", () => ({ useQueryParam: () => null }));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function renderComposer(value: string) {
  render(<Composer workspaceId="w1" channelId="c1" people={[]} channelName="general" highlights={[]} myName="Lan" />);
  const input = screen.getByLabelText(t.channel.messageLabel);
  fireEvent.change(input, { target: { value } });
  return input;
}

describe("Composer keyboard", () => {
  it("should send the message when Enter is pressed", () => {
    const requestSubmit = vi.spyOn(HTMLFormElement.prototype, "requestSubmit").mockImplementation(() => undefined);
    fireEvent.keyDown(renderComposer("hello"), { key: "Enter" });
    expect(requestSubmit).toHaveBeenCalledOnce();
  });

  it.each([
    ["Shift+Enter is pressed", "hello", { key: "Enter", shiftKey: true }],
    ["an input method is still composing", "xin chao", { key: "Enter", isComposing: true }],
    ["the message is blank", "   ", { key: "Enter" }],
  ])("should not send when %s", (_, value, keys) => {
    const requestSubmit = vi.spyOn(HTMLFormElement.prototype, "requestSubmit").mockImplementation(() => undefined);
    fireEvent.keyDown(renderComposer(value), keys);
    expect(requestSubmit).not.toHaveBeenCalled();
  });
});
