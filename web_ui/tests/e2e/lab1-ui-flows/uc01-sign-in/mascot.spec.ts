// Checks the sign-in mascot after a reload, during hover and after a direct tip selection.
import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test("should rotate the tip after a reload and pause on hover", { tag: "@TC-UC01-05" }, async ({ page }) => {
  await page.clock.install();
  await page.goto("/login");
  await page.reload();
  const mascot = page.getByRole("region", { name: t.auth.mascotLabel });
  const tips = t.auth.mascotTips;
  await expect(mascot.getByText(tips[0])).toBeVisible();
  await page.clock.runFor(6000);
  await expect(mascot.getByText(tips[1])).toBeVisible();
  await mascot.hover();
  await page.clock.runFor(6000);
  await expect(mascot.getByText(tips[1])).toBeVisible();
  await mascot.getByRole("button", { name: format(t.auth.tipLabel, { number: 5, total: tips.length }) }).click();
  await expect(mascot.getByText(tips[4])).toBeVisible();
});
