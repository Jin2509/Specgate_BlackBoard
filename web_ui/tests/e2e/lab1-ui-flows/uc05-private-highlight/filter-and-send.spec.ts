// Exercises colour filtering and sending directly from a selected passage in a conversation.
import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";
import { selectText } from "@e2e/support/select-text";

test(
  "should filter by the selected colour without changing the saved collection",
  { tag: "@TC-UC05-02" },
  async ({ page, team, backendApi, signIn }) => {
    const conversation = await backendApi.createConversation(team.member);
    const question = "Compare the datasets and benchmarks";
    await backendApi.createTurn(team.member, conversation.id, question);
    const turn = (await backendApi.listTurns(team.member, conversation.id)).at(-1)!;
    for (const [text, color] of [
      ["datasets", "pink"],
      ["benchmarks", "yellow"],
    ]) {
      await backendApi.callJson("POST", "/private-highlights", {
        token: team.member.token,
        body: { conversationId: conversation.id, turnId: turn.id, text, color },
      });
    }
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/highlights`);
    await page.getByRole("button", { name: format(t.channel.filterColor, { color: t.highlightColors.pink }) }).click();
    await expect(page.getByText("datasets", { exact: true })).toBeVisible();
    await expect(page.getByText("benchmarks", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: t.privateHighlights.allColors }).click();
    await expect(page.getByText("benchmarks", { exact: true })).toBeVisible();
  },
);

test(
  "should send the selected passage directly into the channel",
  { tag: "@TC-UC05-04" },
  async ({ page, team, backendApi, signIn }) => {
    const passage = "Use the holdout dataset";
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.createTurn(team.member, conversation.id, passage);
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
    const sendNow = page.getByRole("toolbar").getByRole("button", { name: t.personal.sendToTeamNow });
    // A selection made before the page hydrates is not seen; select again until the toolbar answers.
    await expect(async () => {
      await selectText(page.locator("[data-turn-id]").last(), passage);
      await expect(sendNow).toBeVisible({ timeout: 1000 });
    }).toPass();
    await sendNow.click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: t.privateHighlights.send, exact: true }).click();
    await expect(dialog).toBeHidden();
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    await expect(page.getByRole("article").filter({ hasText: passage })).toHaveCount(1);
  },
);
