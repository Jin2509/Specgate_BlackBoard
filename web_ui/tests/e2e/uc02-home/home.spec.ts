// Covers the UC02 main flow: a user with a key opens the personal chat from the home page.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC02 home page and badges", () => {
  test("should open the personal chat for a user with a key", { tag: "@TC-UC02-01" }, async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto("/");

    await page.getByRole("link", { name: t.home.chatWithAgent }).click();

    await expect(page).toHaveURL(new RegExp(`/w/${team.member.personalWorkspaceId}/chat`));
  });
});
