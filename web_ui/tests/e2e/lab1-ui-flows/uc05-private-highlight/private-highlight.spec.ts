// Covers UC05: saving, cancelling, refusing and managing private highlights from a conversation with the agent.
import type { Page } from "@playwright/test";

import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";
import { selectAcross, selectText } from "@e2e/support/select-text";

const PRIVATE_HIGHLIGHTS_MAX = 200;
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

  test("should save nothing when the user cancels the toolbar", async ({ page, team, backendApi, signIn }) => {
    await signIn(page, team.member);
    await openConversation(page, team.member.personalWorkspaceId, conversationId());

    await selectText(page.locator("[data-turn-id]").last(), QUESTION);
    await page
      .getByRole("toolbar", { name: t.personal.savePrivateToolbar })
      .getByRole("button", { name: t.common.cancel })
      .click();

    await expect(page.getByRole("toolbar", { name: t.personal.savePrivateToolbar })).toHaveCount(0);
    const listing = await backendApi.callJson<{ total: number }>("GET", "/private-highlights", { token: team.member.token });
    expect(listing.total).toBe(0);
  });

  test("should not offer to save a selection that spans two turns", async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await openConversation(page, team.member.personalWorkspaceId, conversationId());

    const turns = page.locator("[data-turn-id]");
    await selectAcross(turns.first(), turns.last(), QUESTION, QUESTION);

    await expect(page.getByRole("toolbar", { name: t.personal.savePrivateToolbar })).toHaveCount(0);
  });

  test("should refuse an empty passage or words that are not in the turn", async ({ team, backendApi }) => {
    const turnId = (await backendApi.listTurns(team.member, conversationId())).at(-1)!.id;
    const save = (text: string) =>
      backendApi.call("POST", "/private-highlights", {
        token: team.member.token,
        body: { conversationId: conversationId(), turnId, text, color: "yellow" },
      });

    const empty = await save("   ");
    const foreign = await save("words the agent never wrote");

    expect([empty.status(), (await empty.json()).error.code]).toEqual([400, "EMPTY"]);
    expect([foreign.status(), (await foreign.json()).error.code]).toEqual([400, "NOT_IN_TURN"]);
  });

  test("should refuse a highlight on a conversation of another user", async ({ team, backendApi }) => {
    const turnId = (await backendApi.listTurns(team.member, conversationId())).at(-1)!.id;

    const response = await backendApi.call("POST", "/private-highlights", {
      token: team.owner.token,
      body: { conversationId: conversationId(), turnId, text: QUESTION, color: "yellow" },
    });

    expect(response.status()).toBe(404);
  });

  test(
    "should stop saving at the limit and offer cleanup",
    { tag: "@TC-UC05-05" },
    async ({ page, team, backendApi, signIn }) => {
      const turnId = (await backendApi.listTurns(team.member, conversationId())).at(-1)!.id;
      for (let saved = 0; saved < PRIVATE_HIGHLIGHTS_MAX; saved += 1) {
        await backendApi.createPrivateHighlight(team.member, conversationId(), turnId, QUESTION);
      }

      const overLimit = await backendApi.call("POST", "/private-highlights", {
        token: team.member.token,
        body: { conversationId: conversationId(), turnId, text: QUESTION, color: "yellow" },
      });
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/highlights`);

      expect([overLimit.status(), (await overLimit.json()).error.code]).toEqual([409, "HIGHLIGHT_LIMIT"]);
      await expect(page.getByRole("status").first()).toContainText(`${PRIVATE_HIGHLIGHTS_MAX}/${PRIVATE_HIGHLIGHTS_MAX}`);
      await page.getByRole("button", { name: t.privateHighlights.cleanup }).click();
      await expect(page.getByRole("dialog", { name: t.privateHighlights.cleanupTitle })).toBeVisible();
    },
  );

  test("should list a saved highlight and find it by search", async ({ page, team, backendApi, signIn }) => {
    const turnId = (await backendApi.listTurns(team.member, conversationId())).at(-1)!.id;
    await backendApi.createPrivateHighlight(team.member, conversationId(), turnId, QUESTION);
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/highlights`);

    await page.getByLabel(t.privateHighlights.search).fill("MBPP");

    await expect(page.getByText(QUESTION).first()).toBeVisible();
    await page.getByLabel(t.privateHighlights.search).fill("no such words");
    await expect(page.getByText(t.privateHighlights.noMatch)).toBeVisible();
  });

  test("should delete one highlight and clean up by colour", async ({ team, backendApi }) => {
    const turnId = (await backendApi.listTurns(team.member, conversationId())).at(-1)!.id;
    const first = await backendApi.createPrivateHighlight(team.member, conversationId(), turnId, QUESTION);
    await backendApi.createPrivateHighlight(team.member, conversationId(), turnId, QUESTION);

    const deleted = await backendApi.call("DELETE", `/private-highlights/${first.id}`, { token: team.member.token });
    const cleanup = await backendApi.callJson<{ deleted: number; total: number }>("POST", "/private-highlights/cleanup", {
      token: team.member.token,
      body: { color: "yellow" },
    });

    expect(deleted.status()).toBe(204);
    expect(cleanup).toMatchObject({ deleted: 1, total: 0 });
  });
});
