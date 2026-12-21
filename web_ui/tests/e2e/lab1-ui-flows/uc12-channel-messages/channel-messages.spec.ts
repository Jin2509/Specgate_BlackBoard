// Covers UC12: sending channel messages in real time, commands, refusals for empty, too long and outsider messages.
import { format, t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

const MESSAGE_MAX_LENGTH = 20_000;

interface PostedMessage {
  senderKind: string;
  text: string;
  attachment?: { type: string; commands?: unknown[] };
}

test.describe("UC12 channel messages", () => {
  test(
    "should show a sent message to another member without a reload",
    { tag: "@TC-UC12-01" },
    async ({ page, browser, team, signIn }) => {
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      const ownerContext = await browser.newContext();
      const ownerPage = await ownerContext.newPage();
      await signIn(ownerPage, team.owner);
      await ownerPage.goto(`/w/${team.workspace.id}/c/chung`);

      await page.getByLabel(t.channel.messageLabel).fill("Realtime hello from Long");
      await page.getByLabel(t.channel.messageLabel).press("Enter");

      await expect(page.getByText("Realtime hello from Long").first()).toBeVisible();
      await expect(ownerPage.getByText("Realtime hello from Long").first()).toBeVisible();
      await ownerContext.close();
    },
  );

  test("should not send an empty message", async ({ page, team, backendApi, signIn }) => {
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/c/chung`);

    await page.getByLabel(t.channel.messageLabel).fill("   ");
    await page.getByLabel(t.channel.messageLabel).press("Enter");
    const response = await backendApi.call("POST", `/workspaces/${team.workspace.id}/channels/chung/messages`, {
      token: team.member.token,
      body: { text: "   " },
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([400, "EMPTY"]);
    const listing = await backendApi.callJson<{ messages: unknown[] }>(
      "GET",
      `/workspaces/${team.workspace.id}/channels/chung/messages`,
      {
        token: team.member.token,
      },
    );
    expect(listing.messages).toHaveLength(0);
  });

  test("should refuse a message over the length limit", async ({ team, backendApi }) => {
    const response = await backendApi.call("POST", `/workspaces/${team.workspace.id}/channels/chung/messages`, {
      token: team.member.token,
      body: { text: "x".repeat(MESSAGE_MAX_LENGTH + 1) },
    });

    expect(response.status()).toBe(400);
  });

  test("should refuse a message from someone outside the workspace", async ({ team, backendApi, createUser }) => {
    const outsider = await createUser("Stranger");

    const response = await backendApi.call("POST", `/workspaces/${team.workspace.id}/channels/chung/messages`, {
      token: outsider.token,
      body: { text: "Let me post" },
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([403, "NOT_MEMBER"]);
  });

  test("should open Explore for an outsider who opens the channel link", async ({ page, team, createUser, signIn }) => {
    const outsider = await createUser("Wanderer");
    await signIn(page, outsider);

    await page.goto(`/w/${team.workspace.id}/c/chung`);

    await expect(page).toHaveURL(/\/explore/);
  });

  test("should suggest commands after a slash", { tag: "@TC-UC12-02" }, async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/c/chung`);

    await page.getByLabel(t.channel.messageLabel).fill("/");

    await expect(page.getByRole("option", { name: /\/idea/ }).first()).toBeVisible();
  });

  test("should answer /help with the command list", async ({ team, backendApi }) => {
    const posted = await backendApi.createMessage(team.member, team.workspace, "/help");

    const reply = posted.at(-1) as unknown as PostedMessage;
    expect(reply.senderKind).toBe("system");
    expect(reply.attachment?.type).toBe("help");
  });

  test("should guide the user when a command has the wrong syntax", async ({ team, backendApi }) => {
    const posted = (await backendApi.createMessage(team.owner, team.workspace, "/decide soon")) as unknown as PostedMessage[];
    const unknown = (await backendApi.createMessage(team.member, team.workspace, "/nosuchcommand")) as unknown as PostedMessage[];

    expect(posted.at(-1)?.senderKind).toBe("system");
    expect(posted.at(-1)?.text).toContain("/decide #");
    expect(unknown.at(-1)?.text).toContain("/help");
  });

  test(
    "should refuse the channel summary command from a member",
    { tag: "@TC-UC12-03" },
    async ({ page, team, backendApi, signIn }) => {
      const posted = (await backendApi.createMessage(team.member, team.workspace, "/summarize")) as unknown as PostedMessage[];

      expect(posted.at(-1)?.senderKind).toBe("system");
      expect(posted.at(-1)?.attachment).toBeUndefined();
      expect(posted.at(-1)?.text).toContain(format(backendMessages.commands.ownerOnly, { command: "/summarize" }));
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/board`);
      await expect(page.getByText(t.board.channelSummaryHint)).toBeVisible();
    },
  );

  test("should not make any agent reply when a person or agent is mentioned", async ({ team, backendApi }) => {
    const posted = await backendApi.createMessage(
      team.member,
      team.workspace,
      `@${team.owner.displayName} what does your agent think`,
    );

    expect(posted).toHaveLength(1);
  });
});
