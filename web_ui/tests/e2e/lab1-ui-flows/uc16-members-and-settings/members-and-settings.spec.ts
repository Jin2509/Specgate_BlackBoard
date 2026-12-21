// Covers the UC16 main flow: the owner saves a new workspace brief and an empty one is refused.
import { format, t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC16 members and workspace settings", () => {
  test(
    "should let the owner save a new brief and refuse an empty one",
    { tag: "@TC-UC16-01" },
    async ({ page, team, backendApi, signIn }) => {
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/settings`);
      await page.waitForLoadState("networkidle");

      const brief = page.getByRole("textbox", { name: t.settings.brief });
      await brief.focus();
      await brief.press("ControlOrMeta+a");
      await brief.press("Backspace");
      await brief.pressSequentially("Pick a verification tool");
      await expect(brief).toHaveValue("Pick a verification tool");
      await page.getByRole("button", { name: t.settings.saveBrief }).click();
      const empty = await backendApi.call("PATCH", `/workspaces/${team.workspace.id}`, {
        token: team.owner.token,
        body: { brief: " " },
      });

      await expect(page.getByText(t.settings.saved).first()).toBeVisible();
      expect([empty.status(), (await empty.json()).error.code]).toEqual([400, "MISSING_FIELDS"]);
      await page.reload();
      await expect(page.getByRole("textbox", { name: t.settings.brief })).toHaveValue("Pick a verification tool");
    },
  );
});

test(
  "should let only the new owner add work after the ownership transfer",
  { tag: "@TC-UC16-23" },
  async ({ page, team, signIn }) => {
    const workspace = `/w/${team.workspace.id}`;
    const settings = `${workspace}/settings`;
    const actions = (name: string) => page.getByRole("button", { name: format(t.settings.memberActions, { name }) });
    const transfer = page.getByRole("menuitem", { name: t.settings.transfer });
    const memberRow = (name: string) => page.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
    const addTask = page.getByRole("button", { name: t.tasks.add, exact: true });

    await signIn(page, team.member);
    await page.goto(settings);
    await page.waitForLoadState("networkidle");
    await actions(team.member.displayName).click();
    await expect(page.getByRole("menuitem", { name: t.settings.renameInWorkspace })).toBeVisible();
    await expect(transfer).toBeHidden();

    await signIn(page, team.owner);
    await page.goto(settings);
    await page.waitForLoadState("networkidle");
    const dialog = page.getByRole("dialog", { name: format(t.settings.transferTitle, { name: team.member.displayName }) });
    await actions(team.member.displayName).click();
    await transfer.click();
    await dialog.getByRole("button", { name: t.common.cancel }).click();
    await expect(memberRow(team.owner.displayName).getByText(t.settings.owner, { exact: true })).toBeVisible();

    await actions(team.member.displayName).click();
    await transfer.click();
    await dialog.getByRole("button", { name: t.settings.transfer }).click();
    await expect(memberRow(team.member.displayName).getByText(t.settings.owner, { exact: true })).toBeVisible();
    await expect(memberRow(team.owner.displayName).getByText(t.settings.member, { exact: true })).toBeVisible();

    await page.goto(`${workspace}/c/chung`);
    await expect(
      page.getByText(
        format(backendMessages.members.transferred, { previous: team.owner.displayName, next: team.member.displayName }),
      ),
    ).toBeVisible();
    await page.goto(`${workspace}/tasks`);
    await expect(addTask).toBeHidden();

    await signIn(page, team.member);
    await page.goto(`${workspace}/tasks`);
    await page.waitForLoadState("networkidle");
    await addTask.click();
    const taskDialog = page.getByRole("dialog");
    await taskDialog.getByLabel(t.tasks.bodyLabel).fill("Check the handover");
    await taskDialog.getByRole("button", { name: t.tasks.createSubmit }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Check the handover" })).toBeVisible();
  },
);
