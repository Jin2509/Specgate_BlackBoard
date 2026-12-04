// Covers the UC09 main flow: creating a shared workspace and opening its #chung channel.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC09 create a shared workspace", () => {
  test(
    "should create the workspace and open its #chung channel",
    { tag: "@TC-UC09-01" },
    async ({ page, createUser, signIn, uniqueId }) => {
      const owner = await createUser("Founder");
      await signIn(page, owner);
      await page.goto("/");

      await page.getByRole("button", { name: t.workspace.create }).click();
      await page.locator("#workspace-name").fill(`Team ${uniqueId}`);
      await page.locator("#workspace-brief").fill("Choose a project topic");
      await page.getByText(t.workspace.visibilityDiscoverable).click();
      await page.getByRole("button", { name: t.workspace.createButton }).click();

      await expect(page).toHaveURL(/\/w\/[^/]+\/c\/chung/);
      await expect(page.getByRole("link", { name: new RegExp(`Team ${uniqueId}`) }).first()).toBeVisible();
    },
  );
});
