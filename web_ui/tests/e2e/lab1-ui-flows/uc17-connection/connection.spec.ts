// Covers the UC17 main flow: the offline banner appears and sending is locked while offline.
import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC17 unstable connection", () => {
  test(
    "should show the offline banner and lock sending while offline",
    { tag: "@TC-UC17-01" },
    async ({ page, team, signIn }) => {
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await page.getByLabel(t.channel.messageLabel).fill("Draft typed before the outage");

      await page.context().setOffline(true);

      await expect(page.getByText(t.common.offline)).toBeVisible();
      await expect(page.getByLabel(t.channel.messageLabel)).toHaveValue("Draft typed before the outage");
      await page.getByLabel(t.channel.messageLabel).press("Enter");
      await expect(page.getByLabel(t.channel.messageLabel)).toHaveValue("Draft typed before the outage");
      await page.context().setOffline(false);
      await expect(page.getByText(t.common.offline)).toBeHidden();
      await expect(page.getByLabel(t.channel.messageLabel)).toHaveValue("Draft typed before the outage");
    },
  );
});
