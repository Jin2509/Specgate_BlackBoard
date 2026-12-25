// Covers the Lab 1 Summary-9 case: the owner's /summarize posts an unfiltered summary and the board lists it.
import { format, t } from "@/lib/i18n";
import flowInputs from "@e2e/fixtures/flow-inputs.json";
import { expect, test } from "@e2e/fixtures/test";

const inputs = flowInputs.channelSummary;

const DISCUSSION = inputs.discussion;
const SUMMARY_EXCERPT_LENGTH = 40;

test(
  "should post the channel summary by the owner's agent and list it under the channel summary section of the board",
  {
    tag: "@Summary-9",
  },
  async ({ page, team, backendApi, signIn }) => {
    await backendApi.createMessage(team.member, team.workspace, DISCUSSION);
    const posted = await backendApi.createMessage(team.owner, team.workspace, "/summarize");
    const summary = posted.at(-1);
    expect(summary?.text, "the /summarize command must post the summary").toBeTruthy();
    const excerpt = summary!.text.trim().split("\n")[0].slice(0, SUMMARY_EXCERPT_LENGTH);
    await signIn(page, team.owner);

    await page.goto(`/w/${team.workspace.id}/c/chung`);
    const summaryMessage = page.getByRole("article").filter({ hasText: excerpt });
    await expect(summaryMessage).toContainText(format(t.channel.agentOf, { agent: "Claude", name: team.owner.displayName }));
    await expect(summaryMessage).toContainText(t.channel.channelSummaryTag.replace(/^[\s·]+/, ""));

    await page.goto(`/w/${team.workspace.id}/board`);
    const summarySection = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: t.board.channelSummary, exact: true }) });
    await expect(summarySection).toBeVisible();
    await expect(summarySection.getByText(excerpt)).toBeVisible();
  },
);
