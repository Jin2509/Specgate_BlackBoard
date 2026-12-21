// Verifies role-specific board actions and the reason required to decide an idea.
import { format, t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

const IDEA = "Split verification into two stages";

test("should reserve deciding for the owner", { tag: "@TC-UC14-02" }, async ({ page, team, backendApi, signIn }) => {
  await backendApi.createBoardItem(team.member, team.workspace, IDEA);
  const path = `/w/${team.workspace.id}/board`;
  const card = page.getByRole("button").filter({ hasText: IDEA });
  const post = page.getByRole("dialog");
  await signIn(page, team.member);
  await page.goto(path);
  await expect(page.getByText(t.board.waitingOwner)).toBeVisible();
  await card.click();
  await expect(post).toContainText(IDEA);
  await expect(post.getByRole("button", { name: t.board.decide, exact: true })).toHaveCount(0);

  await signIn(page, team.owner);
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await card.click();
  await expect(post.getByRole("button", { name: t.board.decide, exact: true })).toBeDisabled();
});

test(
  "should require a reason in the decision dialog and display it on the board",
  { tag: "@TC-UC14-03" },
  async ({ page, team, backendApi, signIn }) => {
    await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/board`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button").filter({ hasText: IDEA }).click();
    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", { name: t.board.decide, exact: true });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("textbox", { name: t.board.verdictReason }).fill("Fits the three week schedule");
    await confirm.click();
    await expect(dialog.getByText(t.comments.closed)).toBeVisible();
    await page.keyboard.press("Escape");
    const decided = page.getByRole("region", { name: format(t.board.columnLabel, { status: t.status.decided }) });
    await expect(decided).toContainText(IDEA);
    await expect(decided).toContainText("Fits the three week schedule");
  },
);

test(
  "should keep the idea under discussion when the command omits the reason",
  { tag: "@TC-UC14-04" },
  async ({ page, team, backendApi, signIn }) => {
    const idea = await backendApi.createBoardItem(team.member, team.workspace, IDEA);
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
  "should keep comments read-only once decided and open again after reopening",
  { tag: "@TC-UC14-09" },
  async ({ page, team, backendApi, signIn }) => {
    const idea = await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    const board = `/w/${team.workspace.id}/board?idea=${idea.number}`;
    const note = "Keep an independent verification pass.";
    const post = page.getByRole("dialog", { name: format(t.board.postTitle, { number: idea.number }) });
    const input = post.getByRole("textbox", { name: t.comments.writeComment });
    await signIn(page, team.member);
    await page.goto(board);
    await page.waitForLoadState("networkidle");
    await input.fill(note);
    await input.press("Enter");
    await expect(post.getByRole("listitem").filter({ hasText: note })).toContainText(team.member.displayName);

    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/board`);
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(t.board.unread, { exact: true })).toBeVisible();
    await page.getByRole("button").filter({ hasText: IDEA }).click();
    await expect(post).toContainText(note);
    await post.getByRole("textbox", { name: t.board.verdictReason }).fill("Feasible");
    await post.getByRole("button", { name: t.board.decide, exact: true }).click();
    await expect(post.getByText(t.comments.closed)).toBeVisible();
    await expect(input).toBeHidden();

    await post.getByRole("button", { name: t.board.reopen }).click();
    await post.getByRole("textbox", { name: t.board.reopenReason }).fill("New data arrived");
    await post.getByRole("button", { name: t.board.reopenConfirm }).click();
    await expect(input).toBeVisible();
    await expect(post).toContainText("New data arrived");
    await expect(post).toContainText(note);
  },
);

test(
  "should let the owner drag an idea across columns with a reason and confirm a new idea",
  { tag: "@TC-UC14-10" },
  async ({ page, team, signIn }) => {
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/board`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: t.board.addIdea }).click();
    await page.getByLabel(t.board.content).fill(IDEA);
    await page.getByRole("button", { name: t.board.add, exact: true }).click();
    const confirm = page.getByRole("dialog", { name: t.board.confirmAddTitle });
    await expect(confirm).toContainText(t.board.confirmAddDescription);
    await confirm.getByRole("button", { name: t.board.confirmAdd }).click();

    const column = (status: string) => page.getByRole("region", { name: format(t.board.columnLabel, { status }) });
    const card = page.getByRole("button").filter({ hasText: IDEA });
    for (const status of [t.status.decided, t.status.rejected, t.status.discussing]) {
      await card.dragTo(column(status));
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("textbox").fill(`Moved to ${status}`);
      await dialog.getByRole("button", { name: t.board.moveConfirm }).click();
      await expect(dialog).toBeHidden();
      await expect(column(status)).toContainText(IDEA);
    }
  },
);

test(
  "should show another member's comment in an open idea without a reload",
  { tag: "@TC-UC14-11" },
  async ({ page, team, backendApi, signIn }) => {
    const idea = await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/board?idea=${idea.number}`);
    await page.waitForLoadState("networkidle");
    const text = "Measure the cost before deciding.";
    await backendApi.callJson("POST", `/workspaces/${team.workspace.id}/board/${idea.number}/comments`, {
      token: team.member.token,
      body: { text },
    });
    await expect(page.getByRole("dialog")).toContainText(text);
  },
);

test(
  "should pin the idea, follow new comments and give a member the whole window",
  { tag: "@TC-UC14-12" },
  async ({ page, team, backendApi, signIn }) => {
    const idea = await backendApi.createBoardItem(team.member, team.workspace, IDEA);
    const comments = `/workspaces/${team.workspace.id}/board/${idea.number}/comments`;
    const say = (text: string) => backendApi.callJson("POST", comments, { token: team.owner.token, body: { text } });
    for (let index = 1; index <= 12; index += 1) await say(`Point number ${index}`);
    await page.setViewportSize({ width: 760, height: 600 });
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/board?idea=${idea.number}`);
    await page.waitForLoadState("networkidle");
    const post = page.getByRole("dialog");
    const title = post.getByText(IDEA);
    await expect(post.getByText("Point number 12")).toBeInViewport();
    await expect(title).toBeInViewport();
    await expect(post.getByRole("complementary")).toHaveCount(0);

    await say("The newest point");

    await expect(post.getByText("The newest point")).toBeInViewport();
    await expect(title).toBeInViewport();
  },
);
