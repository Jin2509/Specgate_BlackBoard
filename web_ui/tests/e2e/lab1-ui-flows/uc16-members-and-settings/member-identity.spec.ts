// Checks workspace-scoped names, returning members and the length limit for a member's role.
import { format, t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

interface MemberEntry {
  user: { id: string; displayName: string; color: number };
  needsNickname: boolean;
  teamRole: string | null;
}

for (const leaves of [false, true]) {
  test(
    `should reserve the name of a ${leaves ? "departed" : "current"} member`,
    { tag: leaves ? "@TC-UC16-18" : "@TC-UC16-17" },
    async ({ page, team, backendApi, signIn, uniqueId }) => {
      const path = `/workspaces/${team.workspace.id}`;
      const list = () => backendApi.callJson<MemberEntry[]>("GET", `${path}/members`, { token: team.owner.token });
      const [original] = await backendApi.createMessage(team.member, team.workspace, "Original member message");
      await signIn(page, team.owner);
      const message = page.locator(`article[data-message-id="${original.id}"]`);
      const departedName = format(backendMessages.members.departed, { name: team.member.displayName });
      if (leaves) {
        expect((await backendApi.call("DELETE", `${path}/members/me`, { token: team.member.token })).status()).toBe(204);
        expect((await list()).map((entry) => entry.user.id)).not.toContain(team.member.id);
      }
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await expect(message).toHaveAttribute("data-speaker", leaves ? departedName : team.member.displayName);
      const newcomer = await backendApi.createUser(`another-long-${uniqueId}@example.test`, team.member.displayName);
      await backendApi.addMember(team.owner, team.workspace, newcomer);
      expect((await list()).find((entry) => entry.user.id === newcomer.id)).toMatchObject({
        needsNickname: true,
        user: { displayName: "Long 2" },
      });
      const rename = (nickname: string) =>
        backendApi.call("PUT", `${path}/members/me/nickname`, { token: newcomer.token, body: { nickname } });
      const taken = await rename("Long");
      expect([taken.status(), (await taken.json()).error.code]).toEqual([409, "NAME_TAKEN"]);
      expect((await rename("Long B")).status()).toBe(200);
      const [posted] = await backendApi.createMessage(newcomer, team.workspace, "New member message");
      if (leaves) {
        await page.reload();
        await expect(message).toHaveAttribute("data-speaker", departedName);
        await backendApi.addMember(team.owner, team.workspace, team.member);
      }
      await page.reload();
      await expect(message).toHaveAttribute("data-speaker", "Long");
      await expect(page.locator(`article[data-message-id="${posted.id}"]`)).toHaveAttribute("data-speaker", "Long B");
      const members = await list();
      expect(members.find((entry) => entry.user.id === team.member.id)).toMatchObject({
        needsNickname: false,
        user: { displayName: "Long" },
      });
      if (!leaves) {
        const colors = members
          .filter((entry) => [team.member.id, newcomer.id].includes(entry.user.id))
          .map((entry) => entry.user.color);
        expect(new Set(colors).size).toBe(2);
      }
    },
  );
}

test(
  "should stop the team role at forty characters and allow clearing it",
  { tag: "@TC-UC16-19" },
  async ({ page, team, backendApi, signIn }) => {
    const ws = `/workspaces/${team.workspace.id}`;
    const conversation = await backendApi.callJson<{ id: string }>("POST", "/conversations", {
      token: team.member.token,
      body: { workspaceId: team.workspace.id },
    });
    await backendApi.createTurn(team.member, conversation.id, "Which tasks are mine?");
    await signIn(page, team.member);
    await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);
    const heading = page.getByText(format(t.personal.contextHeading, { name: team.workspace.name })).first();
    const expand = page.getByRole("button", { name: format(t.common.expand, { label: t.personal.contextSidebar }) });
    // The context column streams in after the chat; wait until either it or its expand button is on screen.
    await expect(heading.or(expand)).toBeVisible();
    if (!(await heading.isVisible())) await expand.click();
    await page.getByText(t.personal.myTeamRole, { exact: true }).first().click();
    const input = page.getByPlaceholder(t.personal.teamRolePlaceholder);
    const role = "R".repeat(40);
    await input.fill(role);
    await input.press("End");
    await input.pressSequentially("x");
    await expect(input).toHaveValue(role);
    const save = input.locator("xpath=ancestor::form").getByRole("button", { name: t.common.save });
    await save.click();
    const listRole = async () =>
      (await backendApi.callJson<MemberEntry[]>("GET", `${ws}/members`, { token: team.owner.token })).find(
        (entry) => entry.user.id === team.member.id,
      )?.teamRole;
    await expect.poll(listRole).toBe(role);
    const rejected = await backendApi.call("PUT", `${ws}/members/me/team-role`, {
      token: team.member.token,
      body: { teamRole: role + "x" },
    });
    expect([rejected.status(), (await rejected.json()).error.code]).toEqual([400, "TOO_LONG"]);
    await input.fill("");
    await save.click();
    await expect.poll(listRole).toBeNull();
  },
);
