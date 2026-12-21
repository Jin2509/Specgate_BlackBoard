// Covers UC13: highlighting other people's channel messages for one's own agent, own-message rules and limits.
import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";
import { selectText } from "@e2e/support/select-text";

const AGENT_HIGHLIGHTS_MAX = 30;
const OWNER_TEXT = "Runner uses HumanEval plus with three seeds";

test.describe("UC13 highlights for my agent", () => {
  test(
    "should save a passage of another member's message for my agent",
    { tag: "@TC-UC13-01" },
    async ({ page, team, backendApi, signIn }) => {
      await backendApi.createMessage(team.owner, team.workspace, OWNER_TEXT);
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await page.waitForLoadState("networkidle");

      await selectText(page.getByText(OWNER_TEXT).first(), "HumanEval plus");
      await page.getByRole("button", { name: t.channel.highlightForMyAgent }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(t.channel.myNoteOptional).fill("Check the seed count");
      await dialog.getByRole("button", { name: t.channel.saveHighlight }).click();

      await expect(page.getByText(t.channel.highlightSaved).first()).toBeVisible();
      const highlights = await backendApi.callJson<{ total: number }>("GET", `/highlights?workspaceId=${team.workspace.id}`, {
        token: team.member.token,
      });
      expect(highlights.total).toBe(1);
    },
  );

  test(
    "should not offer to save a selection of only my own message",
    { tag: "@TC-UC13-02" },
    async ({ page, team, backendApi, signIn }) => {
      await backendApi.createMessage(team.member, team.workspace, "My own words about seeds");
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await page.waitForLoadState("networkidle");

      await selectText(page.getByText("My own words about seeds").first(), "own words");

      await expect(page.getByText(t.channel.ownSelectionNotice).first()).toBeVisible();
      await expect(page.getByRole("button", { name: t.channel.highlightForMyAgent })).toHaveCount(0);
    },
  );

  test("should drop my own message from a mixed highlight and keep the rest", async ({ team, backendApi }) => {
    const [ownerMessage] = await backendApi.createMessage(team.owner, team.workspace, OWNER_TEXT);
    const [memberMessage] = await backendApi.createMessage(team.member, team.workspace, "I agree with three seeds");

    const response = await backendApi.callJson<{ skipped?: number; highlights?: unknown[] }>(
      "POST",
      `/workspaces/${team.workspace.id}/channels/chung/highlights`,
      {
        token: team.member.token,
        body: {
          segments: [
            { messageId: ownerMessage.id, text: "HumanEval plus" },
            { messageId: memberMessage.id, text: "three seeds" },
          ],
          label: "important",
        },
      },
    );

    expect(JSON.stringify(response)).toContain("HumanEval plus");
    expect(JSON.stringify(response)).not.toContain("I agree");
  });

  test("should refuse a segment whose words are not in the message", async ({ team, backendApi }) => {
    const [ownerMessage] = await backendApi.createMessage(team.owner, team.workspace, OWNER_TEXT);

    const response = await backendApi.call("POST", `/workspaces/${team.workspace.id}/channels/chung/highlights`, {
      token: team.member.token,
      body: { segments: [{ messageId: ownerMessage.id, text: "HumanEval minus" }], label: "important" },
    });

    expect(response.status()).toBe(400);
  });

  test(
    "should allow another highlight after deleting one at the workspace limit",
    { tag: "@TC-UC13-03" },
    async ({ team, backendApi }) => {
      const [ownerMessage] = await backendApi.createMessage(team.owner, team.workspace, OWNER_TEXT);
      const save = () =>
        backendApi.call("POST", `/workspaces/${team.workspace.id}/channels/chung/highlights`, {
          token: team.member.token,
          body: { segments: [{ messageId: ownerMessage.id, text: "HumanEval plus" }], label: "review" },
        });
      const first = await save();
      expect(first.status()).toBe(201);
      const { id } = await first.json();
      for (let saved = 1; saved < AGENT_HIGHLIGHTS_MAX; saved += 1) expect((await save()).status()).toBe(201);

      const overLimit = await save();

      expect(overLimit.status()).toBe(409);
      const removed = await backendApi.call("DELETE", `/highlights/${id}`, { token: team.member.token });
      expect(removed.status()).toBe(204);
      expect((await save()).status()).toBe(201);
    },
  );

  test("should change the label and then remove the highlight", async ({ team, backendApi }) => {
    const [ownerMessage] = await backendApi.createMessage(team.owner, team.workspace, OWNER_TEXT);
    await backendApi.callJson("POST", `/workspaces/${team.workspace.id}/channels/chung/highlights`, {
      token: team.member.token,
      body: { segments: [{ messageId: ownerMessage.id, text: "three seeds" }], label: "important" },
    });
    const listing = await backendApi.callJson<{ groups: Array<{ highlights: Array<{ id: string }> }> }>(
      "GET",
      `/highlights?workspaceId=${team.workspace.id}`,
      { token: team.member.token },
    );
    const highlight = listing.groups[0].highlights[0];

    const relabelled = await backendApi.call("PATCH", `/highlights/${highlight.id}`, {
      token: team.member.token,
      body: { label: "review", note: "Ask the owner" },
    });
    const removed = await backendApi.call("DELETE", `/highlights/${highlight.id}`, { token: team.member.token });

    expect(relabelled.status()).toBe(200);
    expect(removed.status()).toBe(204);
  });
});
