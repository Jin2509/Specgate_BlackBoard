// Covers the UC07 main flow: sending a private highlight into a channel as a quote card.
import { format, t } from "@/lib/i18n";

import type { BackendApi, TestUser } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const PASSAGE = "Pick HumanEval plus";

async function createHighlight(backendApi: BackendApi, user: TestUser): Promise<string> {
  const conversation = await backendApi.createConversation(user);
  await backendApi.createTurn(user, conversation.id, PASSAGE);
  const turnId = (await backendApi.listTurns(user, conversation.id)).at(-1)!.id;
  return (await backendApi.createPrivateHighlight(user, conversation.id, turnId, PASSAGE)).id;
}

test.describe("UC07 send private highlights to a channel", () => {
  test(
    "should send a highlight from the list and show it as a quote card in the channel",
    { tag: "@TC-UC07-01" },
    async ({ page, team, backendApi, signIn }) => {
      await createHighlight(backendApi, team.member);
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/highlights`);

      await page.getByRole("checkbox", { name: t.privateHighlights.pick }).first().check();
      await page.getByRole("button", { name: t.privateHighlights.sendToTeam }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(t.privateHighlights.ownWords).fill("Please review this");
      await dialog.getByRole("button", { name: t.privateHighlights.send, exact: true }).click();

      await expect(page.getByText(format(t.privateHighlights.sentToChannel, { channel: "chung" })).first()).toBeVisible();
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await expect(page.getByText(PASSAGE).first()).toBeVisible();
      await expect(page.getByText("Please review this").first()).toBeVisible();
    },
  );
});
