// Covers UC02: the home page entries for users with and without a key or a team, and the sidebar badges.
import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC02 home page and badges", () => {
  test(
    "should offer to enter a key and find a team for a brand-new user",
    { tag: "@TC-UC02-02" },
    async ({ page, createUser, signIn }) => {
      const user = await createUser("Newcomer");
      await signIn(page, user);

      await page.goto("/");

      await expect(page.getByRole("link", { name: t.home.enterKey })).toBeVisible();
      await expect(page.getByRole("link", { name: t.home.findTeam })).toBeVisible();
      await expect(page.getByText(t.home.noTeamHint)).toBeVisible();
    },
  );

  test("should open the personal chat for a user with a key", { tag: "@TC-UC02-01" }, async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto("/");

    await page.getByRole("link", { name: t.home.chatWithAgent }).click();

    await expect(page).toHaveURL(new RegExp(`/w/${team.member.personalWorkspaceId}/chat`));
  });

  test("should open the shared workspace from the team entry", async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto("/");

    await page.getByRole("link", { name: format(t.home.workWithNamedTeam, { name: team.workspace.name }) }).click();

    await expect(page).toHaveURL(new RegExp(`/w/${team.workspace.id}/c/chung`));
  });

  test(
    "should distinguish the recently opened workspace from a pending request",
    { tag: "@TC-UC02-04" },
    async ({ page, team, teamChannel, backendApi, createUser, signIn, uniqueId }) => {
      const host = await createUser("Host");
      const earlier = await backendApi.createWorkspace(team.member, { name: `Earlier team ${uniqueId}` });
      const pending = await backendApi.createWorkspace(host, { name: `Pending team ${uniqueId}` });
      const request = await backendApi.createJoinRequest(team.member, pending.joinCode);
      const channelPath = `/w/${team.workspace.id}/c/${teamChannel.name}`;
      await signIn(page, team.member);
      await page.goto(`/w/${earlier.id}/c/chung`);
      await expect(page.getByLabel(t.channel.messageLabel)).toBeVisible();
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await page.getByRole("link", { name: teamChannel.name }).click();
      await expect(page).toHaveURL(new RegExp(`${channelPath}$`));
      const home = page.getByRole("link", { name: t.workspace.homeLink });
      await home.click();
      const previous = page.getByRole("link", { name: format(t.home.workWithNamedTeam, { name: earlier.name }) });
      await expect(previous).toBeVisible();
      await expect(previous).not.toContainText(t.home.lastOpened);
      const joined = page.getByRole("link", { name: format(t.home.workWithNamedTeam, { name: team.workspace.name }) });
      await expect(joined).toContainText(t.home.roleMember);
      await expect(joined).toContainText(t.home.lastOpened);
      await joined.click();
      await expect(page).toHaveURL((url) => url.pathname.startsWith(`/w/${team.workspace.id}/`));
      await expect(page.getByRole("link", { name: teamChannel.name })).toBeVisible();

      await home.click();
      const pendingCard = page.getByRole("link", { name: format(t.home.pendingJoinLink, { name: pending.name }) });
      await expect(pendingCard).toContainText(t.home.pendingJoinStatus);
      await pendingCard.click();
      await expect(page).toHaveURL(new RegExp(`/join/${request.id}$`));
      await expect(page.getByText(t.join.statusPendingTitle).first()).toBeVisible();
    },
  );

  test("should show the owner how many join requests are waiting", async ({ page, team, backendApi, createUser, signIn }) => {
    const applicant = await createUser("Applicant");
    await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
    await signIn(page, team.owner);

    await page.goto("/");

    await expect(page.getByLabel(format(t.workspace.pendingCount, { count: 1 })).first()).toBeVisible();
  });

  test("should mark a workspace with unread messages", { tag: "@TC-UC02-03" }, async ({ page, team, backendApi, signIn }) => {
    await signIn(page, team.member);
    await page.goto("/");
    await expect(page.getByRole("link", { name: t.home.chatWithAgent })).toBeVisible();
    await backendApi.createMessage(team.owner, team.workspace, "Fresh message for the badge");

    await expect(page.getByRole("img", { name: format(t.workspace.unreadCount, { count: 1 }) }).first()).toBeVisible();
  });
});
