// Verifies role-specific board actions and the reason required to decide an idea.
import { format, t } from "@/lib/i18n";

import backendMessages from "../fixtures/backend-messages.json";
import { expect, test } from "../fixtures/test";

const IDEA = "Split verification into two stages";

test(
  "should reserve deciding and moving a proposal into discussion for the owner",
  { tag: "@TC-UC14-02" },
  async ({ page, team, backendApi, signIn }) => {
    await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    const path = `/w/${team.workspace.id}/board`;
    await signIn(page, team.member);
    await page.goto(path);
    const card = page.getByRole("button").filter({ hasText: IDEA });
    await expect(page.getByText(IDEA)).toBeVisible();
    await expect(card).toHaveCount(0);
    await expect(page.getByText(t.board.waitingOwner)).toBeVisible();
    const dialog = page.getByRole("dialog");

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
      team.owner,
      team.workspace,
      `/decide #${idea.number} ${backendMessages.commands.decideReasonWord}`,
    );
    expect(posted.at(-1)?.text).toContain(backendMessages.commands.decideNeedsReason);
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/board`);
    await expect(page.locator("section").filter({ hasText: t.status.discussing }).filter({ hasText: IDEA })).toBeVisible();
  },
);

test("should publish an owner's decision without a reason", { tag: "@TC-UC14-06" }, async ({ page, team, signIn }) => {
  const board = `/w/${team.workspace.id}/board`;
  await signIn(page, team.owner);
  await page.goto(board);
  await page.getByRole("button", { name: t.board.writeDecision }).click();
  const dialog = page.getByRole("dialog", { name: t.board.writeDecisionTitle });
  await dialog.getByLabel(t.board.decisionBody).fill(IDEA);
  await dialog.getByRole("button", { name: t.board.writeDecisionSubmit }).click();
  const decided = page.locator("section").filter({ hasText: t.status.decided });
  await expect(decided.getByText(IDEA)).toBeVisible();

  await signIn(page, team.member);
  await page.goto(board);
  await expect(decided.getByText(IDEA)).toBeVisible();
  await expect(page.getByRole("button", { name: t.board.writeDecision })).toBeHidden();
});

test(
  "should credit the original author when the owner rewrites a channel message",
  { tag: "@TC-UC14-07" },
  async ({ page, team, backendApi, signIn }) => {
    const original = "Can we run the checks in two passes?";
    await backendApi.createMessage(team.member, team.workspace, original);
    await signIn(page, team.owner);
    const workspace = `/w/${team.workspace.id}`;
    await page.goto(`${workspace}/c/chung`);
    const message = page.locator("article").filter({ hasText: original });
    await message.hover();
    await message.getByRole("button", { name: t.channel.rewriteAsDecision }).click();
    const dialog = page.getByRole("dialog", { name: t.board.rewriteDecisionTitle });
    await expect(dialog.getByRole("region", { name: t.board.sourcesLabel })).toContainText(original);
    await dialog.getByLabel(t.board.decisionBody).fill(IDEA);
    await dialog.getByRole("button", { name: t.board.writeDecisionSubmit }).click();
    await expect(dialog).toBeHidden();

    await page.goto(`${workspace}/board`);
    const decided = page.locator("section").filter({ hasText: t.status.decided });
    await expect(decided.getByText(IDEA)).toBeVisible();
    await expect(decided).toContainText(
      format(backendMessages.board.rewrittenFrom, { owner: team.owner.displayName, source: team.member.displayName }),
    );
    await page.goto(`${workspace}/c/chung`);
    await expect(message).toContainText(team.member.displayName);
    await expect(message).toContainText(original);
  },
);

test(
  "should keep a member's note visible after the discussion is decided",
  { tag: "@TC-UC14-09" },
  async ({ page, team, backendApi, signIn }) => {
    const idea = await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    const board = `/w/${team.workspace.id}/board`;
    const note = "Keep an independent verification pass.";
    await signIn(page, team.member);
    await page.goto(board);
    const thread = page.getByRole("group", {
      name: format(t.comments.label, { target: format(t.comments.idea, { number: idea.number }) }),
    });
    await expect(thread).toBeHidden();

    const path = `/workspaces/${team.workspace.id}/board/${idea.number}`;
    await backendApi.callJson("PUT", `${path}/status`, { token: team.owner.token, body: { status: "discussing" } });
    await page.reload();
    await thread.getByRole("textbox").fill(note);
    await thread.getByRole("button", { name: t.comments.save }).click();
    await expect(thread.getByText(note)).toBeVisible();

    await signIn(page, team.owner);
    await page.goto(board);
    await expect(thread.getByRole("listitem").filter({ hasText: note })).toContainText(team.member.displayName);
    await page.getByRole("button").filter({ hasText: IDEA }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText(t.board.decide, { exact: true }).click();
    await dialog.getByRole("textbox").fill("Feasible");
    await dialog.getByRole("button", { name: t.board.confirmDecide }).click();
    await expect(dialog).toBeHidden();
    await expect(thread.getByText(note)).toBeVisible();
    await expect(thread.getByRole("textbox")).toBeHidden();
  },
);
