// Covers UC06: linking a conversation to a shared workspace, what the agent reads, digests and losing membership.
import { format, t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

const OWN_MESSAGES_MAX = 50;
const EXTRA_MESSAGES = 6;

test.describe("UC06 group context", () => {
  test(
    "should link a conversation to the workspace and show what the agent reads",
    { tag: "@TC-UC06-01" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.member);
      await backendApi.createTurn(team.member, conversation.id, "Start without context");
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);

      await page.getByRole("combobox", { name: t.personal.teamContext }).click();
      await page.getByRole("option", { name: team.workspace.name }).click();

      await expect(page.getByText(format(t.personal.contextHeading, { name: team.workspace.name })).first()).toBeVisible();
    },
  );

  test("should send the group context with the next question", async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.callJson("PATCH", `/conversations/${conversation.id}`, {
      token: team.member.token,
      body: { workspaceId: team.workspace.id },
    });

    await backendApi.createTurn(team.member, conversation.id, "What did the team decide");
    const answer = (await backendApi.listTurns(team.member, conversation.id)).at(-1)!;

    expect(answer.text).toMatch(/\(\d+ /);
  });

  test("should refuse to link a workspace the user is not a member of", async ({ team, backendApi, createUser }) => {
    const outsider = await createUser("Outsider");
    await backendApi.saveKey(outsider);
    const conversation = await backendApi.createConversation(outsider);

    const response = await backendApi.call("PATCH", `/conversations/${conversation.id}`, {
      token: outsider.token,
      body: { workspaceId: team.workspace.id },
    });

    expect(response.status()).toBe(403);
  });

  test("should keep the conversation but drop the group context after the member leaves", async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.callJson("PATCH", `/conversations/${conversation.id}`, {
      token: team.member.token,
      body: { workspaceId: team.workspace.id },
    });
    await backendApi.call("DELETE", `/workspaces/${team.workspace.id}/members/me`, { token: team.member.token });

    await backendApi.createTurn(team.member, conversation.id, "Am I still reading the team");
    const answer = (await backendApi.listTurns(team.member, conversation.id)).at(-1)!;

    expect(answer.role).toBe("assistant");
    expect(answer.text).not.toMatch(/\(\d+ /);
  });

  test("should warn about old messages left out and summarize them only when asked", async ({
    page,
    team,
    backendApi,
    signIn,
  }) => {
    for (let sent = 0; sent < OWN_MESSAGES_MAX + EXTRA_MESSAGES; sent += 1) {
      await backendApi.createMessage(team.member, team.workspace, `Member note number ${sent}`);
    }
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.callJson("PATCH", `/conversations/${conversation.id}`, {
      token: team.member.token,
      body: { workspaceId: team.workspace.id },
    });
    await backendApi.createTurn(team.member, conversation.id, "Catch me up");
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);

    await expect(page.getByText(format(t.personal.omittedMessages, { count: EXTRA_MESSAGES })).first()).toBeVisible();
    await page.getByRole("button", { name: t.personal.summarizeOld }).first().click();

    await expect(page.getByText(new RegExp(t.personal.digestDone.split("{count}")[0])).first()).toBeVisible();
  });

  test(
    "should unlink the context when the user picks no workspace",
    { tag: "@TC-UC06-02" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.member);
      await backendApi.callJson("PATCH", `/conversations/${conversation.id}`, {
        token: team.member.token,
        body: { workspaceId: team.workspace.id },
      });

      await backendApi.createTurn(team.member, conversation.id, "First question with group context");
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
      const picker = page.getByRole("combobox", { name: t.personal.teamContext });
      await picker.click();
      await page.getByRole("option", { name: t.personal.notLinked }).click();
      await expect(picker).toContainText(t.personal.notLinked);
      await expect(page.getByText(format(t.personal.contextHeading, { name: team.workspace.name }))).toHaveCount(0);
      await page.getByLabel(t.personal.questionLabel).fill("Second question without context");
      await page.getByRole("button", { name: t.personal.sendQuestion }).click();
      await expect.poll(async () => (await backendApi.listTurns(team.member, conversation.id)).length).toBe(4);
      const turns = await backendApi.listTurns(team.member, conversation.id);
      expect(turns[1].text).toContain(backendMessages.agent.readGroupContext);
      expect(turns[3].text).toContain("Second question without context");
      expect(turns[3].text).not.toContain(backendMessages.agent.readGroupContext);
    },
  );
});
