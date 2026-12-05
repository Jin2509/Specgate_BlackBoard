// Covers UC01 part C: signing up and signing in with a one-time code sent by email.
import { format, t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC01 email sign-in", { tag: "@TC-UC01-06" }, () => {
  test("should create the account and open the key screen when a new email verifies its code", async ({
    page,
    backendApi,
    uniqueId,
  }) => {
    const email = `new-${uniqueId}@example.test`;
    await page.goto("/login");

    await page.getByLabel(t.auth.emailLabel).fill(email);
    await page.getByRole("button", { name: t.auth.sendCode }).click();
    await expect(page.getByText(format(t.auth.codeSentTo, { email, minutes: 10 }))).toBeVisible();
    await page.getByLabel(t.auth.codeLabel).fill(await backendApi.getEmailCode(email));
    await page.getByRole("button", { name: t.auth.verifyCode }).click();
    await page.getByLabel(t.auth.displayName).fill("New Tester");
    await page.getByRole("button", { name: t.auth.verifyCode }).click();

    await expect(page).toHaveURL(/\/chat\/key/);
  });

  test("should sign an existing user in and open the home page", async ({ page, backendApi, createUser }) => {
    const user = await createUser("Existing");
    await page.goto("/login");

    await page.getByLabel(t.auth.emailLabel).fill(user.email);
    await page.getByRole("button", { name: t.auth.sendCode }).click();
    await page.getByLabel(t.auth.codeLabel).fill(await backendApi.getEmailCode(user.email));
    await page.getByRole("button", { name: t.auth.verifyCode }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText(format(t.home.greeting, { name: user.displayName }))).toBeVisible();
  });
});
