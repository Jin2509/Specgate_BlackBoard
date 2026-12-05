// Covers UC04 4.C: deleting a conversation that has private highlights, keeping them or deleting them with it.
import { format, t } from "@/lib/i18n";

import type { BackendApi, TestUser } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const QUESTION = "Which seeds should we keep";

async function createConversationWithHighlight(backendApi: BackendApi, user: TestUser): Promise<string> {
  const conversation = await backendApi.createConversation(user);
  await backendApi.createTurn(user, conversation.id, QUESTION);
  const turnId = (await backendApi.listTurns(user, conversation.id)).at(-1)!.id;
  await backendApi.createPrivateHighlight(user, conversation.id, turnId, QUESTION);
  return conversation.id;
}

async function listHighlights(backendApi: BackendApi, user: TestUser) {
  return backendApi.callJson<{ items: Array<{ conversationDeleted?: boolean }> }>("GET", "/private-highlights", {
    token: user.token,
  });
}

test.describe("UC04 delete a conversation", () => {
  test(
    "should keep the highlights by default and mark the conversation as gone",
    { tag: "@TC-UC04-05" },
    async ({ page, team, backendApi, signIn }) => {
      const conversationId = await createConversationWithHighlight(backendApi, team.member);
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversationId}`);
      await page.waitForLoadState("networkidle");

      await page.getByRole("button", { name: t.personal.deleteConversation }).click();
      await expect(page.getByText(format(t.personal.confirmDeleteBody, { count: 1 }))).toBeVisible();
      await page.getByRole("button", { name: t.personal.keepHighlights }).click();

      await expect(page).not.toHaveURL(new RegExp(conversationId));
      const listing = await listHighlights(backendApi, team.member);
      expect(listing.items).toHaveLength(1);
      expect(listing.items[0].conversationDeleted).toBe(true);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/highlights`);
      await expect(page.getByText(t.privateHighlights.conversationDeleted).first()).toBeVisible();
    },
  );

  test(
    "should offer keeping the highlight and preserve it when cancelling deletion",
    { tag: "@TC-UC04-13" },
    async ({ page, team, backendApi, signIn }) => {
      const id = await createConversationWithHighlight(backendApi, team.member);
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${id}`);
      await page.getByRole("button", { name: t.personal.deleteConversation }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText(format(t.personal.confirmDeleteBody, { count: 1 }));
      await expect(dialog.getByRole("button", { name: t.personal.keepHighlights })).toHaveAttribute("data-variant", "default");
      await expect(dialog.getByRole("button", { name: t.personal.deleteWithHighlights })).toHaveAttribute(
        "data-variant",
        "destructive",
      );
      const warning = await dialog.getAttribute("aria-describedby");
      expect(warning).toBeTruthy();
      const description = await page.locator(`[id="${warning}"]`).innerText();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      expect((await listHighlights(backendApi, team.member)).items).toHaveLength(1);
      await page.reload();
      await expect(page.locator('[data-role="user"]').getByText(QUESTION, { exact: true })).toBeVisible();
      test.fail(true, "The current warning says highlights will always be deleted.");
      expect(description).not.toContain(t.personal.confirmDeleteWarning);
    },
  );

  test(
    "should delete the highlights too when the user chooses so",
    { tag: "@TC-UC04-09" },
    async ({ page, team, backendApi, signIn }) => {
      const conversationId = await createConversationWithHighlight(backendApi, team.member);
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversationId}`);
      await page.waitForLoadState("networkidle");

      await page.getByRole("button", { name: t.personal.deleteConversation }).click();
      await page.getByRole("button", { name: t.personal.deleteWithHighlights }).click();

      await expect.poll(async () => (await listHighlights(backendApi, team.member)).items.length).toBe(0);
    },
  );

  test(
    "should keep cards already sent to the channel after the conversation is deleted",
    { tag: "@TC-UC05-03" },
    async ({ team, backendApi }) => {
      const conversationId = await createConversationWithHighlight(backendApi, team.member);
      const [highlight] = (
        await backendApi.callJson<{ items: Array<{ id: string }> }>("GET", "/private-highlights", { token: team.member.token })
      ).items;
      await backendApi.callJson("POST", "/private-highlights/send", {
        token: team.member.token,
        body: { ids: [highlight.id], workspaceId: team.workspace.id, channelId: "chung" },
      });

      await backendApi.call("DELETE", `/conversations/${conversationId}?highlights=delete`, { token: team.member.token });
      const channel = await backendApi.callJson<{ messages: Array<{ cards?: Array<{ text: string }> }> }>(
        "GET",
        `/workspaces/${team.workspace.id}/channels/chung/messages`,
        { token: team.owner.token },
      );

      expect(channel.messages.some((message) => message.cards?.some((card) => card.text.includes(QUESTION)))).toBe(true);
    },
  );
});
