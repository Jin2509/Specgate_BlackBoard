// Verifies role-specific board actions and the reason required to decide an idea.
import { t } from "@/lib/i18n";

import backendMessages from "../fixtures/backend-messages.json";
import { expect, test } from "../fixtures/test";

const IDEA = "Split verification into two stages";

test(
  "should reserve moving a proposal into discussion for the owner",
  { tag: "@TC-UC14-02" },
  async ({ page, team, backendApi, signIn }) => {
    await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    const path = `/w/${team.workspace.id}/board`;
    await signIn(page, team.member);
    await page.goto(path);
    const card = page.getByRole("button").filter({ hasText: IDEA });
    await card.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: t.board.moveToDiscussing })).toHaveCount(0);

    await signIn(page, team.owner);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await card.click();
    await dialog.getByRole("button", { name: t.board.moveToDiscussing }).click();
    const discussing = page
      .locator("section")
      .filter({ hasText: t.status.discussing })
      .getByRole("button")
      .filter({ hasText: IDEA });
    await expect(discussing).toBeVisible();
    await page.reload();
    await expect(discussing).toBeVisible();
  },
);

test(
  "should require a reason in the decision dialog and display it on the board",
  { tag: "@TC-UC14-03" },
  async ({ page, team, backendApi, signIn }) => {
    const idea = await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/board/${idea.number}/status`, {
      token: team.owner.token,
      body: { status: "discussing" },
    });
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/board`);
    await page.getByRole("button").filter({ hasText: IDEA }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText(t.board.decide, { exact: true }).click();
    const confirm = dialog.getByRole("button", { name: t.board.confirmDecide });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("textbox").fill("Fits the three week schedule");
    await confirm.click();
    const decided = page.locator("section").filter({ hasText: t.status.decided });
    await expect(decided).toContainText(IDEA);
    await expect(decided).toContainText("Fits the three week schedule");
  },
);

test(
  "should keep the idea under discussion when the command omits the reason",
  { tag: "@TC-UC14-04" },
  async ({ page, team, backendApi, signIn }) => {
    const idea = await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/board/${idea.number}/status`, {
      token: team.owner.token,
      body: { status: "discussing" },
    });
    const posted = await backendApi.createMessage(
      team.member,
      team.workspace,
      `/decide #${idea.number} ${backendMessages.commands.decideReasonWord}`,
    );
    expect(posted.at(-1)?.text).toContain(backendMessages.commands.decideNeedsReason);
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/board`);
    await expect(
      page.locator("section").filter({ hasText: t.status.discussing }).getByRole("button").filter({ hasText: IDEA }),
    ).toBeVisible();
  },
);
