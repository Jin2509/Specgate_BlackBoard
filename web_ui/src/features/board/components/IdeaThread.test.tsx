// Tests who can reply, edit and delete idea comments, and that a closed idea is read-only.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/i18n";
import type { CommentView } from "@/types/comment";

import { IdeaThread } from "./IdeaThread";

const COMMENT: CommentView = {
  id: 1,
  parentId: null,
  authorId: "minh",
  authorName: "Minh",
  text: "Needs data",
  at: "",
  atLabel: "12/11 14:05",
  isEdited: false,
  isDeleted: false,
};

function renderThread({ viewerId = "minh", isOwner = false, isOpen = true, comments = [COMMENT] } = {}) {
  const actions = {
    create: vi.fn().mockResolvedValue({ ok: true }),
    update: vi.fn().mockResolvedValue({ ok: true }),
    remove: vi.fn().mockResolvedValue({ ok: true }),
  };
  render(<IdeaThread comments={comments} people={[]} viewerId={viewerId} isOwner={isOwner} isOpen={isOpen} actions={actions} />);
  return actions;
}

const findButton = (name: string) => screen.queryByRole("button", { name });

afterEach(cleanup);

describe("IdeaThread", () => {
  it("should send a reply under the comment it answers", async () => {
    const actions = renderThread();
    fireEvent.click(screen.getByRole("button", { name: t.comments.reply }));
    const input = screen.getByRole("textbox", { name: t.comments.writeReply });
    fireEvent.change(input, { target: { value: "Agreed" } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(actions.create).toHaveBeenCalledWith("Agreed", 1));
  });

  it("should offer edit and delete to the author", () => {
    renderThread();
    expect(findButton(t.comments.edit)).toBeInTheDocument();
    expect(findButton(t.comments.delete)).toBeInTheDocument();
  });

  it("should offer only delete to the owner on a member's comment", () => {
    renderThread({ viewerId: "lan", isOwner: true });
    expect(findButton(t.comments.edit)).not.toBeInTheDocument();
    expect(findButton(t.comments.delete)).toBeInTheDocument();
  });

  it("should be read-only when the idea is closed", () => {
    renderThread({ isOpen: false, isOwner: true });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(findButton(t.comments.reply)).not.toBeInTheDocument();
    expect(findButton(t.comments.delete)).not.toBeInTheDocument();
    expect(screen.getByText(t.comments.closed)).toBeInTheDocument();
  });

  it("should keep replies under a deleted comment", () => {
    renderThread({
      comments: [
        { ...COMMENT, text: "", isDeleted: true },
        { ...COMMENT, id: 2, parentId: 1, text: "Still here" },
      ],
    });
    expect(screen.getByText(t.comments.deleted)).toBeInTheDocument();
    expect(screen.getByText("Still here")).toBeInTheDocument();
  });
});

describe("IdeaThread scrolling", () => {
  it("should bring a new comment from someone else into view", () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const actions = { create: vi.fn(), update: vi.fn(), remove: vi.fn() };
    const props = { people: [], viewerId: "minh", isOwner: false, isOpen: true, actions };
    const { rerender } = render(<IdeaThread {...props} comments={[COMMENT]} />);
    expect(scrollIntoView).not.toHaveBeenCalled();

    const reply = { ...COMMENT, id: COMMENT.id + 1, parentId: COMMENT.id, authorId: "lan" };
    rerender(<IdeaThread {...props} comments={[COMMENT, reply]} />);

    expect(scrollIntoView).toHaveBeenCalledOnce();
  });
});
