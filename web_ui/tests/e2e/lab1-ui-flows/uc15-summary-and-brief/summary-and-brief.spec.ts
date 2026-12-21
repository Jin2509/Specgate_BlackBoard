// Verifies that the brief follows the idea board and can be read and downloaded by every member.
import { readFile } from "node:fs/promises";

import { format, t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC15 channel summary and brief", () => {
  test(
    "should show the owner's decision in the brief without rebuilding and let it be downloaded",
    { tag: "@TC-UC15-01" },
    async ({ page, team, backendApi, signIn }) => {
      const idea = await backendApi.createBoardItem(team.member, team.workspace, "Use HumanEval plus");
      await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/board/${idea.number}/decision`, {
        token: team.owner.token,
        body: { decision: "decided", reason: "Standard benchmark" },
      });
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/brief`);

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

  test(
    "should let a member read the brief as the board changes",
    { tag: "@TC-UC15-02" },
    async ({ page, backendApi, team, signIn }) => {
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/brief`);
      await expect(page.getByText(t.brief.liveHint)).toBeVisible();
      const refused = await backendApi.createMessage(team.member, team.workspace, "/brief");
      expect(refused.at(-1)?.text).toContain(format(backendMessages.commands.ownerOnly, { command: "/brief" }));
      await backendApi.createBoardItem(team.member, team.workspace, "Compare two provers");
      await page.reload();
      await expect(page.getByText("Compare two provers").first()).toBeVisible();
      await expect(page.getByRole("button", { name: t.brief.download })).toBeEnabled();
    },
  );

  test(
    "should reflect progress on a decided idea in the board, brief and Markdown",
    { tag: ["@TC-UC14-08", "@TC-UC15-03"] },
    async ({ page, team, backendApi, signIn }) => {
      const idea = "Keep a separate regression pass";
      const title = "Run the regression suite";
      const created = await backendApi.createBoardItem(team.owner, team.workspace, idea);
      await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/board/${created.number}/decision`, {
        token: team.owner.token,
        body: { decision: "decided", reason: "An independent check" },
      });
      const workspace = `/w/${team.workspace.id}`;
      await signIn(page, team.owner);
      await page.goto(`${workspace}/board`);
      const work = page.getByLabel(format(t.board.workLabel, { number: created.number }));
      await work.getByRole("button", { name: t.board.createTask }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(t.tasks.bodyLabel).fill(title);
      await dialog.getByRole("button", { name: t.tasks.createSubmit }).click();
      await expect(work.getByText(format(t.board.workProgress, { done: 0, total: 1 }))).toBeVisible();
      await work.getByRole("link", { name: t.board.openTasks }).click();
      const task = page.getByRole("listitem").filter({ hasText: title });
      await expect(task).toContainText(format(t.tasks.fromIdea, { number: created.number }));

      await signIn(page, team.member);
      await page.goto(`${workspace}/brief`);
      await page.waitForLoadState("networkidle");
      const brief = page.getByRole("article");
      await expect(brief.getByText(idea, { exact: true })).toBeVisible();
      await brief.getByRole("link", { name: format(t.brief.progress, { done: 0, total: 1 }) }).click();
      await expect(page).toHaveURL(new RegExp(`${workspace}/tasks$`));
      await task.getByRole("button", { name: t.tasks.claim }).click();
      await task.getByRole("button").filter({ hasText: t.tasks.doneButton }).click();
      await expect(task).toContainText(t.tasks.statusDone);

      await page
        .getByRole("complementary")
        .getByRole("link", { name: new RegExp(`^${t.board.pageTitle}`) })
        .click();
      await expect(work.getByText(title)).toBeVisible();
      await expect(work.getByText(format(t.board.workProgress, { done: 1, total: 1 }))).toBeVisible();
      await page.getByRole("banner").getByRole("link", { name: t.board.briefLink }).click();
      await expect(brief.getByText(idea, { exact: true })).toBeVisible();
      await expect(brief.getByText(format(t.brief.progress, { done: 1, total: 1 }))).toBeVisible();
      const downloading = page.waitForEvent("download");
      await page.getByRole("button", { name: t.brief.download }).click();
      const markdown = await readFile(await (await downloading).path(), "utf8");
      expect(markdown).toContain(idea);
      expect(markdown).toContain(format(backendMessages.board.markdownProgress, { done: 1, total: 1 }));
    },
  );
});
