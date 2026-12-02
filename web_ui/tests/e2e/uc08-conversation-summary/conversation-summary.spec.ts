// Covers the UC08 main flow: saving the agent's conversation summary as an unsent private highlight.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC08 conversation summary for the team", () => {
  test(
    "should save the summary in private highlights without sending it",
    { tag: "@TC-UC08-01" },
    async ({ page, team, backendApi, signIn }) => {
      const conversation = await backendApi.createConversation(team.member);
      await backendApi.createTurn(team.member, conversation.id, "Which benchmark is fair");
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/${conversation.id}`);

      await page.getByRole("button", { name: t.personal.summarizeForTeam }).click();

      await expect(page.getByText(t.personal.summaryReady).first()).toBeVisible();
      const listing = await backendApi.callJson<{ items: Array<{ kind: string; sends?: unknown[] }> }>(
        "GET",
        "/private-highlights",
        {
          token: team.member.token,
        },
      );
      expect(listing.items.map((item) => item.kind)).toEqual(["summary"]);
      expect(listing.items[0].sends ?? []).toEqual([]);
    },
  );
});
