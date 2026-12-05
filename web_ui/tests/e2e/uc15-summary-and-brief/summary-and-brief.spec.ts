// Verifies building, reading and downloading the workspace brief for each member role.
import { readFile } from "node:fs/promises";

import { format, t } from "@/lib/i18n";

import backendMessages from "../fixtures/backend-messages.json";
import { expect, test } from "../fixtures/test";

test.describe("UC15 channel summary and brief", () => {
  test(
    "should let the owner build and download the brief with its decision reason",
    { tag: "@TC-UC15-01" },
    async ({ page, team, backendApi, signIn }) => {
      const idea = await backendApi.createBoardItem(team.member, team.workspace, "Use HumanEval plus");
      await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/board/${idea.number}/decision`, {
        token: team.member.token,
        body: { decision: "decided", reason: "Standard benchmark" },
      });
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/brief`);

      await page.getByRole("button", { name: t.brief.build, exact: true }).click();
      await expect(page.getByText("Standard benchmark", { exact: false }).first()).toBeVisible();
      await expect(page.getByText("Use HumanEval plus").first()).toBeVisible();
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: t.brief.download }).click();
      const download = await downloadPromise;

      expect(download.suggestedFilename()).toBe(t.brief.fileName);
      const markdown = await readFile(await download.path(), "utf8");
      expect(markdown).toContain("Use HumanEval plus");
      expect(markdown).toMatch(/standard benchmark/i);
    },
  );

  test("should let a member read but not build the brief", { tag: "@TC-UC15-02" }, async ({ page, backendApi, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/brief`);
    await expect(page.getByText(t.brief.emptyMember)).toBeVisible();
    await expect(page.getByRole("button", { name: t.brief.build, exact: true })).toHaveCount(0);
    const refused = await backendApi.createMessage(team.member, team.workspace, "/brief");
    expect(refused.at(-1)?.text).toContain(format(backendMessages.commands.ownerOnly, { command: "/brief" }));
    await backendApi.createMessage(team.owner, team.workspace, "/brief");
    await page.reload();
    await expect(page.getByText(t.brief.ownerBuilds)).toBeVisible();
    await expect(page.getByRole("button", { name: t.brief.download })).toBeEnabled();
    await expect(page.getByRole("button", { name: t.brief.rebuild })).toHaveCount(0);
  });
});
