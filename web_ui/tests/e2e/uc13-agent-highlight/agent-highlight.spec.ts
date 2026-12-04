// Covers the UC13 main flow: saving a passage of another member's message for one's own agent.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";
import { selectText } from "../support/select-text";

const OWNER_TEXT = "Runner uses HumanEval plus with three seeds";

test.describe("UC13 highlights for my agent", () => {
  test(
    "should save a passage of another member's message for my agent",
    { tag: "@TC-UC13-01" },
    async ({ page, team, backendApi, signIn }) => {
      await backendApi.createMessage(team.owner, team.workspace, OWNER_TEXT);
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await page.waitForLoadState("networkidle");

      await selectText(page.getByText(OWNER_TEXT).first(), "HumanEval plus");
      await page.getByRole("button", { name: t.channel.highlightForMyAgent }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(t.channel.myNoteOptional).fill("Check the seed count");
      await dialog.getByRole("button", { name: t.channel.saveHighlight }).click();

      await expect(page.getByText(t.channel.highlightSaved).first()).toBeVisible();
      const highlights = await backendApi.callJson<{ total: number }>("GET", `/highlights?workspaceId=${team.workspace.id}`, {
        token: team.member.token,
      });
      expect(highlights.total).toBe(1);
    },
  );
});
