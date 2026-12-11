// Tests that members can add a note while allowed and still read notes afterwards.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { t } from "@/lib/i18n";

import { CommentThread } from "./CommentThread";

const NOTE = { id: 1, authorName: "Minh", text: "Needs data", at: "", atLabel: "12/11 14:05" };

afterEach(cleanup);

describe("CommentThread", () => {
  it("should send the written note when a member saves it", async () => {
    const onCreate = vi.fn().mockResolvedValue({ ok: true });
    render(<CommentThread target="idea #1" comments={[]} onCreate={onCreate} />);
    fireEvent.click(screen.getByRole("button", { name: t.comments.add }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Needs data" } });
    fireEvent.click(screen.getByRole("button", { name: t.comments.save }));
    await waitFor(() => expect(screen.queryByRole("textbox")).not.toBeInTheDocument());
    expect(onCreate).toHaveBeenCalledWith("Needs data");
  });

  it("should send on Enter from an input that is already open", async () => {
    const onCreate = vi.fn().mockResolvedValue({ ok: true });
    render(<CommentThread target="idea #1" comments={[]} onCreate={onCreate} isAlwaysOpen />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Needs data" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""));
    expect(onCreate).toHaveBeenCalledWith("Needs data");
  });

  it("should keep notes readable when no more can be added", () => {
    render(<CommentThread target="idea #1" comments={[NOTE]} />);
    expect(screen.getByText("Needs data")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: t.comments.add })).not.toBeInTheDocument();
  });
});
