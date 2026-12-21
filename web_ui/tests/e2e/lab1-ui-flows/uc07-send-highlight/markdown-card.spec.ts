// Verifies that two selected Markdown bullets remain a list after the highlight is sent.
import { expect, test } from "@e2e/fixtures/test";

test(
  "should render selected Markdown bullets as list items in a channel card",
  { tag: "@TC-UC07-04" },
  async ({ page, backendApi, team, signIn }) => {
    const text = "- First verifier\n- Second verifier";
    const conversation = await backendApi.createConversation(team.member);
    await backendApi.createTurn(team.member, conversation.id, text);
    // The fake agent echoes only the first line. Use the authored turn to exercise the Markdown renderer.
    const authored = (await backendApi.listTurns(team.member, conversation.id))[0];
    const visibleWords = "First verifier\nSecond verifier";
    const highlight = await backendApi.createPrivateHighlight(team.member, conversation.id, authored.id, visibleWords);
    await backendApi.callJson("POST", "/private-highlights/send", {
      token: team.member.token,
      body: { ids: [highlight.id], workspaceId: team.workspace.id, channelId: "chung" },
    });
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    const card = page.getByRole("article").filter({ hasText: "First verifier" });
    await expect(card.getByRole("listitem")).toHaveText(["First verifier", "Second verifier"]);
  },
);
