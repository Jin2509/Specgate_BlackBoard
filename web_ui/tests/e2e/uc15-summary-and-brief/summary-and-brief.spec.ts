// Covers the UC15 main flow: building the brief and letting a member download it as Markdown.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC15 channel summary and brief", () => {
  test(
    "should build the brief and let a member download it as Markdown",
    { tag: "@TC-UC15-01" },
    async ({ page, team, backendApi, signIn }) => {
      const idea = await backendApi.createBoardItem(team.member, team.workspace, "Use HumanEval plus");
      await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/board/${idea.number}/decision`, {
        token: team.member.token,
        body: { decision: "decided", reason: "Standard benchmark" },
      });
      await backendApi.createMessage(team.owner, team.workspace, "/brief");
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/brief`);

      await expect(page.getByText("Use HumanEval plus").first()).toBeVisible();
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("button", { name: t.brief.download }).click();
      const download = await downloadPromise;

      expect(download.suggestedFilename()).toBe(t.brief.fileName);
    },
  );
});
