// Checks that the shared fixtures sign users in and build a team workspace with its default and scenario channels.
import { format, t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("Shared e2e fixtures", () => {
  test("should sign a created user in without going through the login page", async ({ page, createUser, signIn }) => {
    const user = await createUser("Newcomer");
    await signIn(page, user);

    await page.goto("/");

    await expect(page.getByRole("link", { name: t.home.enterKey })).toBeVisible();
  });

  test("should give the member a shared workspace whose default channel opens", async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto("/");

    await page.getByRole("link", { name: format(t.home.workWithNamedTeam, { name: team.workspace.name }) }).click();

    await expect(page).toHaveURL(new RegExp(`/w/${team.workspace.id}/c/chung`));
  });

  test("should open a channel the owner created for the scenario", async ({ page, team, teamChannel, signIn }) => {
    await signIn(page, team.member);

    await page.goto(`/w/${team.workspace.id}/c/${teamChannel.name}`);

    await expect(page.getByLabel(t.channel.messageLabel)).toBeVisible();
  });
});
