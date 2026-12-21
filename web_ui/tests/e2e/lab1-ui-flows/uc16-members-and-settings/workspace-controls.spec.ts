// Verifies member settings, leaving the workspace and persisted channel order.
import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test("should show a read-only brief to the member", { tag: "@TC-UC16-02" }, async ({ page, team, signIn }) => {
  await signIn(page, team.member);
  await page.goto(`/w/${team.workspace.id}/settings`);
  await expect(page.getByText(t.settings.briefMemberHint)).toBeVisible();
  await expect(page.getByRole("button", { name: t.settings.saveBrief })).toHaveCount(0);
  await expect(page.getByRole("button", { name: t.join.regenerate })).toHaveCount(0);
});

test(
  "should remove membership and direct the former member to Explore",
  { tag: "@TC-UC16-05" },
  async ({ page, backendApi, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/settings`);
    await page.getByRole("button", { name: format(t.settings.memberActions, { name: team.member.displayName }) }).click();
    await page.getByRole("menuitem", { name: t.settings.leave }).click();
    await page.getByRole("alertdialog").or(page.getByRole("dialog")).getByRole("button", { name: t.settings.leave }).click();
    await expect
      .poll(async () => {
        const members = await backendApi.callJson<Array<{ user: { id: string } }>>(
          "GET",
          `/workspaces/${team.workspace.id}/members`,
          { token: team.owner.token },
        );
        return members.map((entry) => entry.user.id);
      })
      .not.toContain(team.member.id);
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    await expect(page).toHaveURL(/\/explore/);
  },
);

test(
  "should persist the owner's channel order when a member tries to reorder it",
  { tag: "@TC-UC16-08" },
  async ({ page, backendApi, team, signIn }) => {
    const name = "peer-review";
    await backendApi.createChannel(team.owner, team.workspace, name);
    const path = `/w/${team.workspace.id}/c/`;
    const channels = page.locator(`a[href^="${path}"]`).filter({ hasText: /^(chung|peer-review)$/ });
    await signIn(page, team.owner);
    await page.goto(path + "chung");
    const draggable = page.locator('[draggable="true"]');
    await draggable.filter({ hasText: name }).dragTo(draggable.filter({ hasText: "chung" }));
    await expect(channels).toHaveText([name, "chung"]);
    await signIn(page, team.member);
    await page.goto(path + "chung");
    await expect(channels).toHaveText([name, "chung"]);
    await channels.last().dragTo(channels.first());
    await page.reload();
    await expect(channels).toHaveText([name, "chung"]);
  },
);
