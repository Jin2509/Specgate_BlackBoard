// Covers the UC12 main flow: a sent channel message reaches another member without a reload.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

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
});
