// Checks reply navigation and lets another channel member inspect an uploaded Word file.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test(
  "should cancel a reply and navigate from a sent reply to the original",
  { tag: "@TC-UC12-05" },
  async ({ page, team, signIn, backendApi }) => {
    const [message] = await backendApi.createMessage(team.member, team.workspace, "Split the runner");
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    const original = page.locator(`article[data-message-id="${message.id}"]`);
    await original.hover();
    await original.getByRole("button", { name: t.channel.replyAction }).click();
    await page.getByRole("button", { name: t.channel.cancelReply }).click();
    await expect(page.getByRole("button", { name: t.channel.cancelReply })).toHaveCount(0);
    await original.hover();
    await original.getByRole("button", { name: t.channel.replyAction }).click();
    await page.getByLabel(t.channel.messageLabel).fill("Agreed on the split");
    await page.getByLabel(t.channel.messageLabel).press("Enter");
    const reply = page.getByRole("article").filter({ hasText: "Agreed on the split" });
    await reply.getByTitle(t.channel.showRepliedMessage).click();
    await expect(original).toBeInViewport();
  },
);

test(
  "should let a second member read a Word attachment posted to the channel",
  { tag: "@TC-UC12-07" },
  async ({ page, backendApi, team, signIn }) => {
    const name = "assignment.docx";
    const upload = await backendApi.upload(team.owner, `/workspaces/${team.workspace.id}/channels/chung/documents`, {
      name,
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: await readFile(path.resolve("tests/e2e/fixtures/documents", name)),
    });
    expect(upload.status()).toBe(201);
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    await page.getByRole("article").filter({ hasText: name }).getByRole("button", { name: t.documents.openText }).click();
    const viewer = page.getByRole("dialog", { name });
    await expect(viewer).toContainText("Submit the drawing on Friday");
    await expect(viewer.getByRole("button", { name: t.documents.downloadMarkdown })).toBeEnabled();
  },
);
