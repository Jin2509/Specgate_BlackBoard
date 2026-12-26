// Covers UC03: saving, rejecting, replacing and deleting the API key, and choosing a model.
import { t } from "@/lib/i18n";
import { INVALID_API_KEY, QUOTA_API_KEY, VALID_API_KEY } from "@e2e/fixtures/backend-api";
import { expect, test } from "@e2e/fixtures/test";

test(
  "should save the selected chat model and use it for the next answer",
  { tag: "@TC-UC03-05" },
  async ({ page, team, signIn }) => {
    const selectedModel = "claude-haiku-5-5";
    await signIn(page, team.owner);
    await page.goto(`/w/${team.owner.personalWorkspaceId}/chat`);
    const picker = page.getByRole("combobox", { name: t.personal.model });
    await expect(picker).toHaveText("claude-sonnet-5-5");
    await picker.click();
    await page.getByRole("option", { name: selectedModel, exact: true }).click();
    await expect(picker).toHaveText(selectedModel);
    await expect(picker).toBeEnabled();
    await page.reload();
    await expect(picker).toHaveText(selectedModel);

    await page.getByLabel(t.personal.questionLabel).fill("Which benchmark should we use?");
    await page.getByRole("button", { name: t.personal.sendQuestion }).click();
    // The router keeps the new-conversation page hidden in the DOM, so only the visible answer counts.
    const answerModel = page
      .locator('[data-role="assistant"]')
      .getByText(selectedModel, { exact: true })
      .filter({ visible: true });
    await expect(answerModel).toBeVisible();
  },
);

test.describe("UC03 API key and model", () => {
  test(
    "should save a working key and show only its last four characters",
    { tag: "@TC-UC03-01" },
    async ({ page, createUser, signIn }) => {
      const user = await createUser("Keyholder");
      await signIn(page, user);
      await page.goto(`/w/${user.personalWorkspaceId}/chat/key`);

      await page.locator("#api-key").fill(VALID_API_KEY);
      await page.getByRole("button", { name: t.personal.checkAndSave }).click();

      await expect(page).toHaveURL(new RegExp(`/w/${user.personalWorkspaceId}/chat$`));
      await page.goto(`/w/${user.personalWorkspaceId}/chat/key`);
      await expect(page.getByText(VALID_API_KEY.slice(-4), { exact: false }).first()).toBeVisible();
      await expect(page.getByText(VALID_API_KEY)).toHaveCount(0);
    },
  );

  test(
    "should preserve the previously saved key when its replacement is rejected",
    { tag: "@TC-UC03-02" },
    async ({ page, backendApi, createUser, signIn }) => {
      const user = await createUser("Badkey");
      await backendApi.saveKey(user);
      await signIn(page, user);
      await page.goto(`/w/${user.personalWorkspaceId}/chat/key`);

      await page.getByRole("button", { name: t.personal.changeKey }).click();
      await page.locator("#api-key").fill(INVALID_API_KEY);
      await page.getByRole("button", { name: t.personal.checkAndReplace }).click();

      await expect(page.getByText(t.errors.invalidKey).first()).toBeVisible();
      await page.reload();
      await expect(page.getByText(VALID_API_KEY.slice(-4), { exact: false }).first()).toBeVisible();
    },
  );

  test("should explain an out-of-quota key in plain words", async ({ page, createUser, signIn }) => {
    const user = await createUser("Quota");
    await signIn(page, user);
    await page.goto(`/w/${user.personalWorkspaceId}/chat/key`);

    await page.locator("#api-key").fill(QUOTA_API_KEY);
    await page.getByRole("button", { name: t.personal.checkAndSave }).click();

    await expect(page.getByText(t.errors.quota).first()).toBeVisible();
  });

  test("should reject a malformed API address", async ({ backendApi, createUser }) => {
    const user = await createUser("Badurl");

    const response = await backendApi.call("PUT", "/me/key", {
      token: user.token,
      body: { provider: "openai-compatible", apiKey: VALID_API_KEY, baseUrl: "not a url" },
    });

    expect(response.status()).toBe(400);
    expect((await response.json()).error.code).toBe("KEY_BAD_URL");
  });

  test("should refuse a model the key does not offer", async ({ backendApi, createUser }) => {
    const user = await createUser("Model");
    await backendApi.saveKey(user);

    const response = await backendApi.call("PATCH", "/me/key", { token: user.token, body: { model: "no-such-model" } });

    expect(response.status()).toBe(400);
    expect((await response.json()).error.code).toBe("MODEL_NOT_AVAILABLE");
  });

  test(
    "should delete the key after confirmation and block chatting",
    { tag: "@TC-UC03-03" },
    async ({ page, backendApi, createUser, signIn }) => {
      const user = await createUser("Deleter");
      await backendApi.saveKey(user);
      await signIn(page, user);
      await page.goto(`/w/${user.personalWorkspaceId}/chat/key`);

      await page.getByRole("button", { name: t.personal.deleteKey }).click();
      await page
        .getByRole("alertdialog")
        .or(page.getByRole("dialog"))
        .getByRole("button", { name: t.personal.deleteKey })
        .click();

      await expect(page.getByRole("button", { name: t.personal.checkAndSave })).toBeVisible();
      const conversation = await backendApi.createConversation(user);
      const turn = await backendApi.call("POST", `/conversations/${conversation.id}/turns`, {
        token: user.token,
        body: { text: "Hello" },
      });
      expect(turn.status()).toBe(409);
    },
  );
});

test("should recognise the provider from the key prefix", { tag: "@TC-UC03-04" }, async ({ page, createUser, signIn }) => {
  const user = await createUser("Detector");
  await signIn(page, user);
  await page.goto(`/w/${user.personalWorkspaceId}/chat/key`);
  await page.waitForLoadState("networkidle");

  await page.locator("#api-key").fill("sk-ant-e2e-detected-key-aaaaaaaa1234");

  await expect(page.getByText("Anthropic", { exact: true })).toBeVisible();
});
