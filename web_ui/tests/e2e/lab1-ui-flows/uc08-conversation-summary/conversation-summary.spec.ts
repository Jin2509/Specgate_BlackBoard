// Covers UC08: the agent's summary of a conversation saved as an unsent private highlight, and its refusals.
import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC08 conversation summary for the team", () => {
  test(
    "should save the summary in private highlights without sending it",
    { tag: "@TC-UC08-01" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.member);
      await backendApi.createTurn(team.member, conversation.id, "Which benchmark is fair");
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);

      await page.getByRole("button", { name: t.personal.summarizeForTeam }).click();

      await expect(page.getByText(t.personal.summaryReady).first()).toBeVisible();
      const listing = await backendApi.callJson<{ items: Array<{ kind: string; sends?: unknown[] }> }>(
        "GET",
        "/private-highlights",
        {
          token: team.member.token,
        },
      );
      expect(listing.items.map((item) => item.kind)).toEqual(["summary"]);
      expect(listing.items[0].sends ?? []).toEqual([]);
      await page.getByRole("dialog").getByRole("link", { name: t.personal.openList }).click();
      await expect(page).toHaveURL(/\/highlights\?kind=summary$/);
      await expect(page.getByRole("checkbox", { name: t.privateHighlights.pick })).toHaveCount(1);
    },
  );

  test("should refuse to summarize a conversation without any answer", async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);

    const response = await backendApi.call("POST", `/conversations/${conversation.id}/summary`, { token: team.member.token });

    expect([response.status(), (await response.json()).error.code]).toEqual([409, "EMPTY"]);
  });

  test("should refuse to summarize when the user has no key", async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.createTurn(team.member, conversation.id, "Answer before the key is gone");
    await backendApi.call("DELETE", "/me/key", { token: team.member.token });

    const response = await backendApi.call("POST", `/conversations/${conversation.id}/summary`, { token: team.member.token });

    expect(response.status()).toBe(409);
  });

  test("should attach at most four original turns to a summary", async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);
    for (const question of ["One", "Two", "Three"]) await backendApi.createTurn(team.member, conversation.id, question);
    const summary = await backendApi.callJson<{ id: string }>("POST", `/conversations/${conversation.id}/summary`, {
      token: team.member.token,
    });
    const turnIds = (await backendApi.listTurns(team.member, conversation.id)).map((turn) => turn.id);

    const response = await backendApi.call("PATCH", `/private-highlights/${summary.id}`, {
      token: team.member.token,
      body: { attachedTurnIds: turnIds.slice(0, 5) },
    });

    expect(response.status()).toBe(400);
  });

  test("should send the summary as a summary card in the channel", async ({ page, team, backendApi, signIn }) => {
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.createTurn(team.member, conversation.id, "Wrap this up");
    const summary = await backendApi.callJson<{ id: string }>("POST", `/conversations/${conversation.id}/summary`, {
      token: team.member.token,
    });
    await backendApi.callJson("POST", "/private-highlights/send", {
      token: team.member.token,
      body: { ids: [summary.id], workspaceId: team.workspace.id, channelId: "chung" },
    });
    await signIn(page, team.owner);

    await page.goto(`/w/${team.workspace.id}/c/chung`);

    await expect(
      page.getByText(new RegExp(t.channel.quoteSummary.replace("{name}", team.member.displayName))).first(),
    ).toBeVisible();
  });
});
