// Covers the UC05 main flow: saving a selected passage of an answer as a private highlight.
import type { Page } from "@playwright/test";

import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";
import { selectText } from "../support/select-text";

const QUESTION = "Compare HumanEval and MBPP";

test.describe("UC05 private highlights", () => {
  test.beforeEach(async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.createTurn(team.member, conversation.id, QUESTION);
    test.info().annotations.push({ type: "conversation", description: conversation.id });
  });

  const openConversation = async (page: Page, personalId: string, conversationId: string) => {
    await page.goto(`/w/${personalId}/chat/${conversationId}`);
    await page.waitForLoadState("networkidle");
  };

  const conversationId = () => test.info().annotations.find((note) => note.type === "conversation")!.description!;

  test(
    "should save a selected passage of an answer and say nothing went to the team",
    { tag: "@TC-UC05-01" },
    async ({ page, team, backendApi, signIn }) => {
      await signIn(page, team.member);
      await openConversation(page, team.member.personalWorkspaceId, conversationId());

      await selectText(page.locator("[data-turn-id]").last(), QUESTION);
      const toolbar = page.getByRole("toolbar", { name: t.personal.savePrivateToolbar });
      await toolbar.getByRole("button", { name: t.common.save }).click();

      await expect(page.getByText(t.personal.savedPrivate)).toBeVisible();
      const listing = await backendApi.callJson<{ total: number }>("GET", "/private-highlights", { token: team.member.token });
      expect(listing.total).toBe(1);
    },
  );
});
