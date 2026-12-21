// Covers UC07: sending private highlights into a channel as quote cards, resend warnings and refused sends.
import { format, t } from "@/lib/i18n";
import type { BackendApi, TestUser } from "@e2e/fixtures/backend-api";
import { expect, test } from "@e2e/fixtures/test";

const PASSAGE = "Pick HumanEval plus";

async function createHighlight(backendApi: BackendApi, user: TestUser): Promise<string> {
  const conversation = await backendApi.createConversation(user);
  await backendApi.createTurn(user, conversation.id, PASSAGE);
  const turnId = (await backendApi.listTurns(user, conversation.id)).at(-1)!.id;
  return (await backendApi.createPrivateHighlight(user, conversation.id, turnId, PASSAGE)).id;
}

test.describe("UC07 send private highlights to a channel", () => {
  test(
    "should send a highlight from the list and show it as a quote card in the channel",
    { tag: "@TC-UC07-01" },
    async ({ page, team, backendApi, signIn }) => {
      await createHighlight(backendApi, team.member);
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/highlights`);

      await page.getByRole("checkbox", { name: t.privateHighlights.pick }).first().check();
      await page.getByRole("button", { name: t.privateHighlights.sendToTeam }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(t.privateHighlights.ownWords).fill("Please review this");
      await dialog.getByRole("button", { name: t.privateHighlights.send, exact: true }).click();

      await expect(page.getByText(format(t.privateHighlights.sentToChannel, { channel: "chung" })).first()).toBeVisible();
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await expect(page.getByText(PASSAGE).first()).toBeVisible();
      await expect(page.getByText("Please review this").first()).toBeVisible();
    },
  );

  test(
    "should ask before sending the same highlight to the same channel again",
    { tag: "@TC-UC07-02" },
    async ({ team, backendApi }) => {
      const highlightId = await createHighlight(backendApi, team.member);
      const body = { ids: [highlightId], workspaceId: team.workspace.id, channelId: "chung" };
      await backendApi.callJson("POST", "/private-highlights/send", { token: team.member.token, body });

      const again = await backendApi.call("POST", "/private-highlights/send", { token: team.member.token, body });
      const confirmed = await backendApi.call("POST", "/private-highlights/send", {
        token: team.member.token,
        body: { ...body, confirm: true },
      });

      expect([again.status(), (await again.json()).error.code]).toEqual([409, "ALREADY_SENT"]);
      expect(confirmed.status()).toBe(201);
    },
  );

  test("should warn when the passage was written while reading another group's context", async ({ team, backendApi }) => {
    const other = await backendApi.createWorkspace(team.member, { name: `Other team ${Date.now()}` });
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.callJson("PATCH", `/conversations/${conversation.id}`, {
      token: team.member.token,
      body: { workspaceId: other.id },
    });
    await backendApi.createTurn(team.member, conversation.id, PASSAGE);
    const turnId = (await backendApi.listTurns(team.member, conversation.id)).at(-1)!.id;
    const highlight = await backendApi.createPrivateHighlight(team.member, conversation.id, turnId, PASSAGE);

    const response = await backendApi.call("POST", "/private-highlights/send", {
      token: team.member.token,
      body: { ids: [highlight.id], workspaceId: team.workspace.id, channelId: "chung" },
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([409, "OTHER_CONTEXT"]);
  });

  test("should refuse to send into a workspace the user has left", async ({ team, backendApi }) => {
    const highlightId = await createHighlight(backendApi, team.member);
    await backendApi.call("DELETE", `/workspaces/${team.workspace.id}/members/me`, { token: team.member.token });

    const response = await backendApi.call("POST", "/private-highlights/send", {
      token: team.member.token,
      body: { ids: [highlightId], workspaceId: team.workspace.id, channelId: "chung" },
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([403, "NOT_MEMBER"]);
  });

  test("should refuse a card whose content was emptied", async ({ team, backendApi }) => {
    const highlightId = await createHighlight(backendApi, team.member);

    const response = await backendApi.call("POST", "/private-highlights/send", {
      token: team.member.token,
      body: { ids: [highlightId], workspaceId: team.workspace.id, channelId: "chung", overrides: { [highlightId]: "   " } },
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([400, "EMPTY"]);
  });

  test(
    "should list my highlights first when typing @ in the composer",
    { tag: "@TC-UC07-03" },
    async ({ page, team, backendApi, signIn }) => {
      await createHighlight(backendApi, team.member);
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/c/chung`);

      await page.getByLabel(t.channel.messageLabel).fill("@");

      await page.getByRole("option", { name: new RegExp(t.channel.myHighlights) }).click();
      await page.getByRole("option").filter({ hasText: PASSAGE }).click();
      const composer = page.getByLabel(t.channel.messageLabel);
      await composer.fill("Please review this passage");
      await composer.press("Enter");
      await expect
        .poll(async () => {
          const channel = await backendApi.callJson<{ messages: Array<{ text: string; cards?: Array<{ text: string }> }> }>(
            "GET",
            `/workspaces/${team.workspace.id}/channels/chung/messages`,
            { token: team.owner.token },
          );
          return channel.messages
            .filter((message) => message.text === "Please review this passage")
            .map((message) => message.cards?.map((card) => card.text));
        })
        .toEqual([[PASSAGE]]);
    },
  );
});
