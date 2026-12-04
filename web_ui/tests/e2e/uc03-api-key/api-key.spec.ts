// Covers the UC03 main flow: saving a working API key that is shown only by its last four characters.
import { t } from "@/lib/i18n";

import { VALID_API_KEY } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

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
});
