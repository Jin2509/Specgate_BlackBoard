// Covers the Lab 1 PersonalWorkspace cases that had no test: opening a new conversation and deleting one without highlights.
import { format, t } from "@/lib/i18n";
import flowInputs from "@e2e/fixtures/flow-inputs.json";
import { expect, test } from "@e2e/fixtures/test";

const inputs = flowInputs.newConversation;

test.describe("PersonalWorkspace new and deleted conversations", () => {
  test(
    "should open an empty conversation with the model in the composer and the attach and context buttons",
    {
      tag: "@PersonalWorkspace-5",
    },
    async ({ page, team, signIn }) => {
      await signIn(page, team.owner);
      await page.goto(`/w/${team.owner.personalWorkspaceId}/chat`);

      await page.getByRole("link", { name: t.personal.newConversation }).first().click();

      await expect(page.getByText(t.personal.emptyTitle)).toBeVisible();
      const composer = page.getByPlaceholder(new RegExp(`^${format(t.personal.askPlaceholder, { model: "" }).trim()} .+`));
      await expect(composer).toBeVisible();
      await expect(page.getByRole("button").filter({ hasText: t.personal.attachDocumentShort })).toBeVisible();
      await expect(page.getByRole("combobox", { name: t.personal.teamContext })).toBeVisible();
    },
  );

  test(
    "should delete a conversation without highlights without asking about them",
    {
      tag: "@PersonalWorkspace-12",
    },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.owner);
      await backendApi.createTurn(team.owner, conversation.id, inputs.conversationToDelete);
      const conversationUrl = `/w/${team.owner.personalWorkspaceId}/chat/${conversation.id}`;
      await signIn(page, team.owner);
      await page.goto(conversationUrl);
      await expect(page.getByRole("link", { name: new RegExp(inputs.conversationToDelete) }).first()).toBeVisible();

      await page.getByRole("button", { name: t.personal.deleteConversation }).click();
      const dialog = page.getByRole("dialog", { name: t.personal.confirmDeleteTitle });
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("button", { name: t.personal.keepHighlights })).toHaveCount(0);
      await dialog.getByRole("button", { name: t.personal.deleteConversation }).click();

      await expect(page).not.toHaveURL(new RegExp(conversation.id));
      await expect(page.getByRole("link", { name: new RegExp(inputs.conversationToDelete) })).toHaveCount(0);
      const reopened = await backendApi.call("GET", `/conversations/${conversation.id}`, { token: team.owner.token });
      expect(reopened.status()).toBe(404);
      await page.goto(conversationUrl);
      await expect(page.getByText(inputs.conversationToDelete)).toHaveCount(0);
    },
  );
});
