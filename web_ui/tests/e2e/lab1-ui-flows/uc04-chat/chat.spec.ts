// Covers UC04: asking the private agent, regenerating, renaming and the failure paths of a chat turn.
import { t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

const FAKE_PROVIDER_ERROR = "[fake-error]";

test(
  "should show a provider overload error reported after an answer fragment",
  { tag: "@TC-UC04-14" },
  async ({ page, team, backendApi, signIn }) => {
    const conversation = await backendApi.createConversation(team.member);
    const question = "Review the verification plan";
    const at = new Date().toISOString();
    const user = { id: "test-question", role: "user", text: question, at };
    const error = {
      id: "test-answer",
      role: "assistant",
      model: "claude-sonnet-5-5",
      text: backendMessages.agent.overloaded,
      error: "OVERLOADED",
      at,
    };
    const events = [
      ["user", { turn: user }],
      ["delta", { text: "Start with a small benchmark." }],
      ["error", { turn: error }],
    ];
    await page.route(`**/conversations/${conversation.id}/turns`, (route) =>
      route.fulfill({
        contentType: "text/event-stream",
        body: events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join(""),
      }),
    );
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
    await page.getByLabel(t.personal.questionLabel).fill(question);
    await page.getByRole("button", { name: t.personal.sendQuestion }).click();

    await expect(page.locator('[data-role="user"]').getByText(question, { exact: true })).toBeVisible();
    await expect(
      page.locator('[data-role="assistant"]').getByText(backendMessages.agent.overloaded, { exact: true }),
    ).toBeVisible();
  },
);

test(
  "should remember the previous question after reopening a conversation",
  { tag: "@TC-UC04-02" },
  async ({ page, backendApi, team, signIn }) => {
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.createTurn(team.member, conversation.id, "Which dataset?");
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
    await page.getByLabel(t.personal.questionLabel).fill("What about the second dataset?");
    await page.getByRole("button", { name: t.personal.sendQuestion }).click();
    await expect(page.getByText(backendMessages.agent.remembersPreviousQuestion)).toBeVisible();
    await page.reload();
    await expect(page.locator('[data-role="user"]').getByText("Which dataset?", { exact: true })).toBeVisible();
    await expect(page.getByText("What about the second dataset?", { exact: true })).toBeVisible();
  },
);

test.describe("UC04 chat with the private agent", () => {
  test("should show the question at once and stream the answer", { tag: "@TC-UC04-01" }, async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat`);

    await page.getByLabel(t.personal.questionLabel).fill("Which dataset should we use");
    await page.getByRole("button", { name: t.personal.sendQuestion }).click();

    await expect(page.getByText("Which dataset should we use").first()).toBeVisible();
    await expect(page.getByText(/"Which dataset should we use"/).first()).toBeVisible();
    await expect(page.getByRole("button", { name: t.personal.regenerate })).toBeVisible();
  });

  test(
    "should keep the old answer as a version after regenerating",
    { tag: "@TC-UC04-04" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.member);
      await backendApi.createTurn(team.member, conversation.id, "Name three risks");
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
      await page.waitForLoadState("networkidle");

      await page.getByRole("button", { name: t.personal.regenerate }).click();

      await expect
        .poll(async () => {
          const turns = await backendApi.callJson<{ turns: Array<{ role: string; versions?: string[] }> }>(
            "GET",
            `/conversations/${conversation.id}`,
            { token: team.member.token },
          );
          return turns.turns.at(-1)?.versions?.length ?? 0;
        })
        .toBe(2);
    },
  );

  test(
    "should let the user switch between answer versions",
    { tag: "@TC-UC04-04" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.member);
      await backendApi.createTurn(team.member, conversation.id, "Name three risks");
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);

      // The fake provider can return the same words twice, so identify each displayed answer by its saved turn.
      const answer = page.locator('[data-role="assistant"]:not([data-local])');
      await expect(answer).toBeVisible();
      const originalId = await answer.getAttribute("data-turn-id");
      const originalText = await answer.locator("[data-turn-body]").innerText();
      await answer.getByRole("button", { name: t.personal.regenerate }).click();
      await expect(answer).not.toHaveAttribute("data-turn-id", originalId!);
      await expect(answer).toBeVisible();
      const regeneratedId = await answer.getAttribute("data-turn-id");
      const regeneratedText = await answer.locator("[data-turn-body]").innerText();

      await answer.hover();
      const previous = answer.getByRole("button", { name: new RegExp(backendMessages.agent.previousVersionPattern, "i") });
      await expect(previous, "The new answer must offer a way to open the original version").toBeVisible();
      await previous.click();
      await expect(answer).toHaveAttribute("data-turn-id", originalId!);
      await expect(answer.locator("[data-turn-body]")).toHaveText(originalText);
      await answer.hover();
      await answer.getByRole("button", { name: new RegExp(backendMessages.agent.nextVersionPattern, "i") }).click();
      await expect(answer).toHaveAttribute("data-turn-id", regeneratedId!);
      await expect(answer.locator("[data-turn-body]")).toHaveText(regeneratedText);
    },
  );

  test(
    "should replace the answer with an error and keep the question when the provider fails",
    { tag: "@TC-UC04-03" },
    async ({ page, team, signIn }) => {
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat`);

      await page.getByLabel(t.personal.questionLabel).fill(`Break the provider ${FAKE_PROVIDER_ERROR}`);
      await page.getByRole("button", { name: t.personal.sendQuestion }).click();

      await expect(page.getByText(`Break the provider ${FAKE_PROVIDER_ERROR}`).first()).toBeVisible();
      await expect(page.getByText(t.errors.quota).first()).toBeVisible();
    },
  );

  test("should open the key screen when a user without a key wants to chat", async ({ page, createUser, signIn }) => {
    const user = await createUser("Keyless");
    await signIn(page, user);

    await page.goto("/");
    await page.getByRole("link", { name: t.home.enterKey }).click();

    await expect(page).toHaveURL(/\/chat\/key/);
  });

  test(
    "should preserve the draft and disable sending when the browser goes offline before submission",
    { tag: "@TC-UC17-01" },
    async ({ page, team, signIn }) => {
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat`);
      const composer = page.getByLabel(t.personal.questionLabel);
      const send = page.getByRole("button", { name: t.personal.sendQuestion });
      const draft = "Question before an outage";
      await composer.fill(draft);
      await expect(send).toBeEnabled();

      await page.context().setOffline(true);
      await expect(page.getByText(t.common.offline)).toBeVisible();
      await expect(send).toBeDisabled();
      await expect(composer).toHaveValue(draft);
      await page.context().setOffline(false);
      await expect(page.getByText(t.common.offline)).toBeHidden();
      await expect(send).toBeEnabled();
      await expect(composer).toHaveValue(draft);
    },
  );

  test(
    "should report the failed send and keep the typed question when the request is interrupted",
    { tag: "@TC-UC04-15" },
    async ({ page, team, signIn, backendApi }) => {
      const conversation = await backendApi.createConversation(team.member);
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
      const composer = page.getByLabel(t.personal.questionLabel);
      const draft = "Question during an outage";
      await composer.fill(draft);
      await page.route(`**/conversations/${conversation.id}/turns`, (route) => route.abort("internetdisconnected"), { times: 1 });
      await page.getByRole("button", { name: t.personal.sendQuestion }).click();

      await expect(page.getByText(t.errors.backendUnreachable).first()).toBeVisible();
      await expect(composer).toHaveValue(draft);
    },
  );

  test("should rename a conversation and cut a name to 80 characters", async ({ team, backendApi }) => {
    const conversation = await backendApi.createConversation(team.member);

    const renamed = await backendApi.call("PATCH", `/conversations/${conversation.id}`, {
      token: team.member.token,
      body: { title: "Dataset choice" },
    });
    const tooLong = await backendApi.call("PATCH", `/conversations/${conversation.id}`, {
      token: team.member.token,
      body: { title: "x".repeat(81) },
    });

    expect(renamed.status()).toBe(200);
    expect(tooLong.status()).toBe(200);
    expect(((await tooLong.json()) as { title: string }).title).toHaveLength(80);
  });

  test(
    "should answer not found for a conversation of another user",
    { tag: "@TC-UC04-06" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.owner);
      await signIn(page, team.member);

      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);

      await expect(page.getByText(t.common.notFoundTitle).or(page.getByText(t.personal.noConversation)).first()).toBeVisible();
    },
  );
});
