// Covers the UC06 main flow: linking a conversation to a shared workspace and showing what the agent reads.
import { format, t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC06 group context", () => {
  test(
    "should link a conversation to the workspace and show what the agent reads",
    { tag: "@TC-UC06-01" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.member);
      await backendApi.createTurn(team.member, conversation.id, "Start without context");
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);

      await page.getByRole("combobox", { name: t.personal.teamContext }).click();
      await page.getByRole("option", { name: team.workspace.name }).click();

      await expect(page.getByText(format(t.personal.contextHeading, { name: team.workspace.name })).first()).toBeVisible();
    },
  );
});
