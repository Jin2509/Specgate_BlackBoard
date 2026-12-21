// Covers UC01 part C: signing up and signing in with a one-time code sent by email.
import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC01 email sign-in", () => {
  test(
    "should create the account and open the key screen when a new email verifies its code",
    { tag: "@TC-UC01-06" },
    async ({ page, backendApi, uniqueId }) => {
      const email = `new-${uniqueId}@example.test`;
      await page.goto("/login");

      await page.getByLabel(t.auth.emailLabel).fill(email);
      await page.getByRole("button", { name: t.auth.sendCode }).click();
      await expect(page.getByText(format(t.auth.codeSentTo, { email, minutes: 10 }))).toBeVisible();
      await page.getByLabel(t.auth.codeLabel).fill(await backendApi.getEmailCode(email));
      await page.getByRole("button", { name: t.auth.verifyCode }).click();
      await page.getByLabel(t.auth.displayName).fill("New Tester");
      await page.getByRole("button", { name: t.auth.verifyCode }).click();

      await expect(page).toHaveURL((url) => url.pathname.endsWith("/chat/key"), { timeout: 30_000 });
    },
  );

  test(
    "should sign an existing user in and open the home page",
    { tag: ["@TC-UC01-01", "@TC-UC01-06"] },
    async ({ page, backendApi, createUser }) => {
      const user = await createUser("Existing");
      await page.goto("/");
      await expect(page).toHaveURL(/\/login/);

      await page.getByLabel(t.auth.emailLabel).fill(user.email);
      await page.getByRole("button", { name: t.auth.sendCode }).click();
      await expect(page.getByText(format(t.auth.codeSentTo, { email: user.email, minutes: 10 }))).toBeVisible();
      await page.getByLabel(t.auth.codeLabel).fill(await backendApi.getEmailCode(user.email));
      await page.getByRole("button", { name: t.auth.verifyCode }).click();

      await expect(page).toHaveURL(/\/$/);
      await expect(page.getByRole("heading", { name: format(t.home.greeting, { name: user.displayName }) })).toBeVisible();
    },
  );

  test(
    "should ask for a display name after verifying a new email from the sign-up tab",
    { tag: "@TC-UC01-03" },
    async ({ page, backendApi, uniqueId }) => {
      const email = `signup-${uniqueId}@example.test`;
      await page.goto("/login");
      await page.getByRole("tab", { name: t.auth.signUp }).click();
      await expect(page.locator('input[type="password"]')).toHaveCount(0);
      await page.getByLabel(t.auth.emailLabel).fill(email);
      await page.getByRole("button", { name: t.auth.sendCode }).click();
      await page.getByLabel(t.auth.codeLabel).fill(await backendApi.getEmailCode(email));
      await page.getByRole("button", { name: t.auth.verifyCode }).click();
      await expect(page.getByLabel(t.auth.displayName)).toBeVisible();
    },
  );

  test(
    "should reuse the Google account and its workspace when the same email signs in",
    { tag: "@TC-UC01-08" },
    async ({ page, backendApi, uniqueId }) => {
      const email = `google-${uniqueId}@example.test`;
      const displayName = "Returning";
      await backendApi.createEmailCode(email);
      const session = await backendApi.callJson<{ token: string; user: { id: string } }>("POST", "/auth/dev-sessions", {
        body: { provider: "google", login: email, email, displayName, code: await backendApi.getEmailCode(email) },
      });
      const me = await backendApi.callJson<{ personalWorkspaceId: string }>("GET", "/me", { token: session.token });
      const workspace = await backendApi.createWorkspace(
        { email, displayName, token: session.token, id: session.user.id, personalWorkspaceId: me.personalWorkspaceId },
        { name: `Google workspace ${uniqueId}` },
      );

      await page.goto("/login");
      await page.getByLabel(t.auth.emailLabel).fill(email);
      await page.getByRole("button", { name: t.auth.sendCode }).click();
      await page.getByLabel(t.auth.codeLabel).fill(await backendApi.getEmailCode(email));
      await page.getByRole("button", { name: t.auth.verifyCode }).click();

      await expect(page.getByRole("heading", { name: format(t.home.greeting, { name: displayName }) })).toBeVisible();
      await page.goto(`/w/${workspace.id}/board`);
      await expect(page.getByRole("heading", { name: t.board.pageTitle })).toBeVisible();
    },
  );
});
