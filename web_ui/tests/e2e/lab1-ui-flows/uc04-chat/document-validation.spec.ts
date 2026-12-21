// Checks the file viewer, text limits and rejection messages for conversation documents.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";
import { createTextPdf } from "@e2e/support/sample-files";

const FIXTURES = path.resolve("tests/e2e/fixtures/documents");
const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MAX_CHARS = 60_000;

for (const sample of [
  { name: "assignment.docx", text: "Submit the drawing on Friday", tag: "@TC-UC04-10" },
  { name: "long-assignment.docx", text: "Document verification. ".repeat(3000) + "End of source document", tag: "@TC-UC04-12" },
]) {
  test(`should show the extracted text for ${sample.name}`, { tag: sample.tag }, async ({ page, team, backendApi, signIn }) => {
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.createTurn(team.member, conversation.id, "Read the assignment");
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: t.personal.attachDocument }).click();
    await (await chooser).setFiles(path.join(FIXTURES, sample.name));
    const chip = page.getByRole("button", { name: sample.name, exact: true });
    if (sample.text.length > MAX_CHARS) {
      await expect(
        page.getByText(format(t.personal.documentTruncated, { sent: MAX_CHARS, total: sample.text.length })),
      ).toBeVisible();
    }
    await chip.click();
    const viewer = page.getByRole("dialog", { name: sample.name });
    await expect(viewer.getByRole("button", { name: t.documents.copyMarkdown })).toBeVisible();
    const downloaded = page.waitForEvent("download");
    await viewer.getByRole("button", { name: t.documents.downloadMarkdown }).click();
    const file = await downloaded;
    expect((await readFile(await file.path(), "utf8")).trimEnd()).toBe(sample.text.slice(0, MAX_CHARS).trimEnd());
    if (sample.text.length > MAX_CHARS) {
      await expect(viewer).toContainText(format(t.documents.viewerTruncated, { kept: MAX_CHARS, total: sample.text.length }));
      await expect(viewer).not.toContainText("End of source document");
    }
  });
}

test("should refuse protected and damaged files without attaching them", { tag: "@TC-UC04-11" }, async ({ team, backendApi }) => {
  const conversation = await backendApi.createConversation(team.member);
  const documents = `/conversations/${conversation.id}/documents`;
  for (const [name, mimeType, buffer, code, status] of [
    ["protected.pdf", "application/pdf", await readFile(path.join(FIXTURES, "protected.pdf")), "DOCUMENT_ENCRYPTED", 422],
    ["broken.pdf", "application/pdf", createTextPdf("Draft").subarray(0, 30), "DOCUMENT_UNREADABLE", 422],
    ["broken.docx", WORD, (await readFile(path.join(FIXTURES, "assignment.docx"))).subarray(0, 30), "DOCUMENT_UNREADABLE", 422],
    ["renamed.docx", WORD, Buffer.from("plain text"), "DOCUMENT_TYPE_UNSUPPORTED", 415],
  ] as const) {
    const response = await backendApi.upload(team.member, documents, { name, mimeType, buffer });
    expect([response.status(), (await response.json()).error.code], name).toEqual([status, code]);
  }
  expect(await backendApi.callJson("GET", documents, { token: team.member.token })).toEqual([]);
});
