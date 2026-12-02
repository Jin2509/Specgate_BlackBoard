// Covers the UC04 main flow: asking the private agent and seeing the answer stream in.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC04 chat with the private agent", () => {
  test("should show the question at once and stream the answer", { tag: "@TC-UC04-01" }, async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat`);

    await page.getByLabel(t.personal.questionLabel).fill("Which dataset should we use");
    await page.getByRole("button", { name: t.personal.sendQuestion }).click();

    await expect(page.getByText("Which dataset should we use").first()).toBeVisible();
    await expect(page.getByText(/"Which dataset should we use"/).first()).toBeVisible();
    await expect(page.getByRole("button", { name: t.personal.regenerate })).toBeVisible();
  });
});
