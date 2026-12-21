// Covers UC04 attachments: reading a PDF into the conversation and refusing large, extra, scanned or foreign files.
import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";
import { createBlankPdf, createTextPdf } from "@e2e/support/sample-files";

const DOCUMENTS_PER_CONVERSATION_MAX = 5;
const DOCUMENT_SIZE_MAX_BYTES = 10 * 1024 * 1024;
const PDF = "application/pdf";

test.describe("UC04 conversation attachments", () => {
  test(
    "should read an attached PDF and let the agent use it",
    { tag: "@TC-UC04-07" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.member);
      await backendApi.createTurn(team.member, conversation.id, "Before the file");
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
      await page.waitForLoadState("networkidle");

      const chooser = page.waitForEvent("filechooser");
      await page.getByRole("button", { name: t.personal.attachDocument }).click();
      await (
        await chooser
      ).setFiles({ name: "assignment.pdf", mimeType: PDF, buffer: createTextPdf("Build a verifier for HumanEval") });

      await expect(page.getByText("assignment.pdf").first()).toBeVisible();
      const documents = await backendApi.callJson<Array<{ fileName?: string; name?: string }>>(
        "GET",
        `/conversations/${conversation.id}/documents`,
        { token: team.member.token },
      );
      expect(documents).toHaveLength(1);
      await backendApi.createTurn(team.member, conversation.id, "Summarize the file");
      const answer = (await backendApi.listTurns(team.member, conversation.id)).at(-1)!;
      expect(answer.role).toBe("assistant");
    },
  );

  test("should refuse a file over 10 MB", { tag: "@TC-UC04-08" }, async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);

    const response = await backendApi.upload(team.member, `/conversations/${conversation.id}/documents`, {
      name: "huge.pdf",
      mimeType: PDF,
      buffer: Buffer.concat([createTextPdf("Big"), Buffer.alloc(DOCUMENT_SIZE_MAX_BYTES)]),
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([413, "DOCUMENT_TOO_LARGE"]);
  });

  test("should refuse a sixth file in the same conversation", { tag: "@TC-UC04-08" }, async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);
    for (let index = 0; index < DOCUMENTS_PER_CONVERSATION_MAX; index += 1) {
      const accepted = await backendApi.upload(team.member, `/conversations/${conversation.id}/documents`, {
        name: `paper-${index}.pdf`,
        mimeType: PDF,
        buffer: createTextPdf(`Paper number ${index}`),
      });
      expect(accepted.status()).toBe(201);
    }

    const sixth = await backendApi.upload(team.member, `/conversations/${conversation.id}/documents`, {
      name: "paper-6.pdf",
      mimeType: PDF,
      buffer: createTextPdf("One too many"),
    });

    expect(sixth.status()).toBe(409);
  });

  test("should refuse a scanned PDF with no text", { tag: "@TC-UC04-08" }, async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);

    const response = await backendApi.upload(team.member, `/conversations/${conversation.id}/documents`, {
      name: "scan.pdf",
      mimeType: PDF,
      buffer: createBlankPdf(),
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([422, "DOCUMENT_NO_TEXT"]);
  });

  test(
    "should refuse a file that is neither PDF nor Word, and an empty one",
    { tag: "@TC-UC04-08" },
    async ({ team, backendApi }) => {
      const conversation = await backendApi.createConversation(team.member);

      const image = await backendApi.upload(team.member, `/conversations/${conversation.id}/documents`, {
        name: "photo.png",
        mimeType: "image/png",
        buffer: Buffer.from("not really an image"),
      });
      const empty = await backendApi.upload(team.member, `/conversations/${conversation.id}/documents`, {
        name: "empty.pdf",
        mimeType: PDF,
        buffer: Buffer.alloc(0),
      });

      expect([image.status(), (await image.json()).error.code]).toEqual([415, "DOCUMENT_TYPE_UNSUPPORTED"]);
      expect([empty.status(), (await empty.json()).error.code]).toEqual([400, "EMPTY"]);
    },
  );

  test("should refuse a file attached to another user's conversation", async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.owner);

    const response = await backendApi.upload(team.member, `/conversations/${conversation.id}/documents`, {
      name: "intrude.pdf",
      mimeType: PDF,
      buffer: createTextPdf("Not yours"),
    });

    expect(response.status()).toBe(404);
  });
});
