// Covers the UC14 main flow: adding an idea with /idea and seeing it in the proposed column.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC14 idea board", () => {
  test(
    "should add an idea with /idea and show it in the proposed column",
    { tag: "@TC-UC14-01" },
    async ({ page, team, signIn }) => {
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/c/chung`);

      await page.getByLabel(t.channel.messageLabel).fill("/idea Use HumanEval plus as the main dataset");
      await page.getByLabel(t.channel.messageLabel).press("Enter");
      await page.goto(`/w/${team.workspace.id}/board`);

      await expect(page.getByText("Use HumanEval plus as the main dataset").first()).toBeVisible();
    },
  );
});
