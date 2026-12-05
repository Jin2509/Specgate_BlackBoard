// Covers UC01 part A on the simulated provider screen: picking a known account, returning to the wanted page, sign-up.
import { format, t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC01 simulated Google and GitHub sign-in", () => {
  test(
    "should sign a known GitHub account in from the account chooser",
    { tag: "@TC-UC01-01" },
    async ({ page, backendApi, uniqueId }) => {
      const login = `chooser-${uniqueId}`;
      await backendApi.createGithubUser(login, "Chooser");
      await page.goto("/login");

      await page.getByRole("link", { name: format(t.auth.continueWith, { provider: "GitHub" }) }).click();
      await expect(page.getByText(t.auth.chooseAccount)).toBeVisible();
      await page.getByText(login, { exact: true }).click();

      await expect(page.getByText(format(t.home.greeting, { name: "Chooser" }))).toBeVisible();
    },
  );

  test(
    "should open the page the guest wanted after choosing an account",
    { tag: "@TC-UC01-02" },
    async ({ page, backendApi, uniqueId }) => {
      const login = `returning-${uniqueId}`;
      const owner = await backendApi.createGithubUser(login, "Returning");
      const workspace = await backendApi.createWorkspace(owner, { name: `Board ${uniqueId}` });
      const boardPath = `/w/${workspace.id}/board`;

      await page.goto(boardPath);
      await expect(page).toHaveURL(/\/login/);
      await page.getByRole("link", { name: format(t.auth.continueWith, { provider: "GitHub" }) }).click();
      await page.getByText(login, { exact: true }).click();

      await expect(page).toHaveURL(new RegExp(`${boardPath}$`));
      await expect(page.getByRole("link", { name: new RegExp(workspace.name) }).first()).toBeVisible();
    },
  );

  test("should offer sign-up with Google and GitHub and no password field", { tag: "@TC-UC01-03" }, async ({ page }) => {
    await page.goto("/login");

    await page.getByRole("tab", { name: t.auth.signUp }).click();

    await expect(page.getByRole("link", { name: format(t.auth.signUpWith, { provider: "Google" }) })).toBeVisible();
    await expect(page.getByRole("link", { name: format(t.auth.signUpWith, { provider: "GitHub" }) })).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  });
});
