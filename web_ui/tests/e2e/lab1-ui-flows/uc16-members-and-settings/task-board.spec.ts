// Verifies assignment, claim, lock and progress actions against the shared workspace board.
import { format, t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

const TASK = "Build the runner";

test(
  "should let a member claim, release and complete an available task",
  { tag: ["@TC-UC16-03", "@TC-UC16-09"] },
  async ({ page, team, backendApi, signIn }) => {
    const task = await backendApi.createTask(team.owner, team.workspace, TASK, { unassigned: true });
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/tasks`);
    const row = page.getByRole("listitem").filter({ hasText: TASK });
    await row.getByRole("button", { name: t.tasks.claim }).click();
    await expect(row).toContainText(team.member.displayName);
    await row.getByRole("button", { name: t.tasks.release }).click();
    await expect(row.getByRole("button", { name: t.tasks.claim })).toBeVisible();
    await expect(row).toContainText(t.tasks.statusTodo);
    const completion = await backendApi.createTask(team.owner, team.workspace, "Check the results", { unassigned: true });
    await page.reload();
    const other = page.getByRole("listitem").filter({ hasText: "Check the results" });
    await other.getByRole("button", { name: t.tasks.claim }).click();
    await other.getByRole("button", { name: format(t.tasks.markDone, { number: completion.number }) }).click();
    await expect(page.getByRole("region", { name: t.tasks.statusDone }).getByText("Check the results")).toBeVisible();
    await page.goto(`/w/${team.workspace.id}/c/chung`);
    await expect(
      page.getByText(format(backendMessages.tasks.claimed, { name: team.member.displayName, number: task.number, title: TASK }), {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByText(format(backendMessages.tasks.released, { name: team.member.displayName, number: task.number })),
    ).toBeVisible();
  },
);

test(
  "should reject task creation while the board is locked",
  { tag: "@TC-UC16-04" },
  async ({ page, team, backendApi, signIn }) => {
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/tasks`);
    await page.getByRole("button", { name: t.tasks.lock, exact: true }).click();
    await expect(page.getByText(t.tasks.lockedNotice)).toBeVisible();
    const messages = await backendApi.createMessage(team.owner, team.workspace, `/task ${TASK}`);
    expect(messages.at(-1)?.text).toContain(backendMessages.commands.boardLockedWord);
    await page.reload();
    await expect(page.getByText(t.tasks.lockedNotice)).toBeVisible();
    await expect(page.getByText(TASK)).toHaveCount(0);
    await page.getByRole("button", { name: t.tasks.unlock, exact: true }).click();
    await expect(page.getByText(t.tasks.lockedNotice)).toBeHidden();
  },
);

test("should reject the task command from a member", { tag: "@TC-UC16-06" }, async ({ page, team, backendApi, signIn }) => {
  const posted = await backendApi.createMessage(team.member, team.workspace, `/task ${TASK}`);
  expect(posted.at(-1)?.text).toContain(backendMessages.commands.ownerOnlyTask);
  await signIn(page, team.member);
  await page.goto(`/w/${team.workspace.id}/tasks`);
  await expect(page.getByText(TASK)).toHaveCount(0);
  await expect(page.getByRole("button", { name: t.tasks.add })).toHaveCount(0);
});

test(
  "should assign a named member and leave an unmatched mention unassigned",
  { tag: "@TC-UC16-14" },
  async ({ page, team, backendApi, signIn }) => {
    await backendApi.createMessage(team.owner, team.workspace, `/task @Long ${TASK}`);
    await backendApi.createMessage(team.owner, team.workspace, "/task @UnknownMember Review the draft");
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/tasks`);
    const assigned = page.getByRole("listitem").filter({ hasText: TASK });
    await expect(assigned).toContainText(team.member.displayName);
    await expect(assigned.getByRole("button", { name: t.tasks.start })).toBeVisible();
    const unassigned = page.getByRole("listitem").filter({ hasText: "@UnknownMember Review the draft" });
    await expect(unassigned.getByRole("button", { name: t.tasks.claim })).toBeVisible();
  },
);

for (const lock of ["task", "board"] as const) {
  test(
    `should let the assignee update progress while the ${lock} is locked`,
    { tag: lock === "task" ? "@TC-UC16-10" : "@TC-UC16-16" },
    async ({ page, team, backendApi, signIn }) => {
      const path = `/workspaces/${team.workspace.id}/tasks`;
      const task = await backendApi.callJson<{ number: number }>("POST", path, {
        token: team.owner.token,
        body: { body: TASK, assigneeId: team.member.id },
      });
      await backendApi.createTask(team.owner, team.workspace, "Open task", { unassigned: true });
      await backendApi.callJson("PUT", lock === "task" ? `${path}/${task.number}/lock` : `${path}/lock`, {
        token: team.owner.token,
        body: { locked: true },
      });
      await signIn(page, team.member);
      await page.goto(`/w/${team.workspace.id}/tasks`);
      const row = page.getByRole("listitem").filter({ hasText: TASK });
      if (lock === "board") {
        await expect(page.getByText(t.tasks.lockedNotice)).toBeVisible();
        await expect(page.getByRole("listitem").filter({ hasText: "Open task" })).toContainText(t.tasks.waitingClaim);
      } else {
        await expect(row).toContainText(t.tasks.lockedBadge);
      }
      await expect(row.getByRole("button", { name: t.tasks.release })).toHaveCount(0);
      await row.getByRole("button", { name: t.tasks.start }).click();
      await expect(row).toContainText(t.tasks.statusDoing);
      await row.getByLabel(format(t.tasks.markDone, { number: task.number })).click();
      await expect(row).toContainText(t.tasks.statusDone);
      await page.reload();
      await expect(row).toContainText(t.tasks.statusDone);
      if (lock === "board") {
        await signIn(page, team.owner);
        await page.goto(`/w/${team.workspace.id}/tasks`);
        await page.waitForLoadState("networkidle");
        await expect(page.getByText(t.tasks.lockedNotice)).toBeVisible();
        await expect(row.getByRole("combobox", { name: format(t.tasks.assignTask, { number: task.number }) })).toBeHidden();
        await page.getByRole("button", { name: t.tasks.unlock, exact: true }).click();
        await expect(page.getByText(t.tasks.lockedNotice)).toBeHidden();
        await page.getByRole("link", { name: "chung", exact: true }).click();
        await expect(
          page.getByText(format(backendMessages.tasks.boardUnlocked, { owner: team.owner.displayName })),
        ).toBeVisible();
      }
    },
  );
}

test(
  "should filter claimed and unassigned tasks by their actual status",
  { tag: "@TC-UC16-20" },
  async ({ page, team, backendApi, signIn }) => {
    const waitingTitle = "Review the notes";
    await backendApi.createTask(team.owner, team.workspace, TASK, { unassigned: true });
    await backendApi.createTask(team.owner, team.workspace, waitingTitle, { unassigned: true });
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/tasks`);
    const claimed = page.getByRole("listitem").filter({ hasText: TASK });
    const waiting = page.getByRole("listitem").filter({ hasText: waitingTitle });
    const doing = page.getByRole("region", { name: t.tasks.statusDoing }).getByText(TASK);
    const todo = page.getByRole("region", { name: t.tasks.statusTodo }).getByText(waitingTitle);
    const filters = page.getByRole("group", { name: t.tasks.filterLabel });
    await claimed.getByRole("button", { name: t.tasks.claim }).click();
    await expect(doing).toBeVisible();

    await filters.getByRole("button", { name: new RegExp(`^${t.tasks.filterMine}`) }).click();
    await expect(doing).toBeVisible();
    await expect(waiting).toBeHidden();
    await filters.getByRole("button", { name: new RegExp(`^${t.tasks.filterWaiting}`) }).click();
    await expect(todo).toBeVisible();
    await expect(claimed).toBeHidden();
    await filters.getByRole("button", { name: new RegExp(`^${t.tasks.filterAll}`) }).click();
    await expect(todo).toBeVisible();
    await expect(doing).toBeVisible();
  },
);

test(
  "should reopen completed work without changing its assignee",
  { tag: "@TC-UC16-24" },
  async ({ page, team, backendApi, signIn }) => {
    const task = await backendApi.createTask(team.owner, team.workspace, TASK, { unassigned: true });
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/tasks`);
    const row = page.getByRole("listitem").filter({ hasText: TASK });
    await row.getByRole("button", { name: t.tasks.claim }).click();
    await page.getByRole("button", { name: new RegExp(`^${t.tasks.filterMine}`) }).click();
    const complete = row.getByRole("button", { name: format(t.tasks.markDone, { number: task.number }) });
    await complete.click();
    await expect(page.getByRole("region", { name: t.tasks.statusDone }).getByText(TASK)).toBeVisible();
    await row.getByRole("button", { name: format(t.tasks.markDoing, { number: task.number }) }).click();
    await expect(page.getByRole("region", { name: t.tasks.statusDoing }).getByText(TASK)).toBeVisible();
    await expect(row).toContainText(team.member.displayName);
    await expect(complete).toBeVisible();
  },
);

test(
  "should open the task board from a deadline notice and show that notice once",
  { tag: "@TC-UC16-21" },
  async ({ page, team, backendApi, signIn }) => {
    const workspace = `/w/${team.workspace.id}`;
    await page.clock.install();
    await signIn(page, team.member);
    await page.goto(`${workspace}/tasks`);
    await page.goto(`${workspace}/c/chung`);
    const task = await backendApi.callJson<{ number: number }>("POST", `/workspaces/${team.workspace.id}/tasks`, {
      token: team.owner.token,
      body: { body: TASK, assigneeId: team.member.id, dueAt: new Date(Date.now() + 10 * 60_000).toISOString() },
    });
    await page.reload();
    const notice = page
      .getByRole("listitem")
      .filter({ hasText: format(t.tasks.noticeDueSoon, { number: task.number, body: TASK, hours: 1 }) });
    await notice.getByRole("link", { name: t.tasks.openBoard }).click();
    await expect(page).toHaveURL(new RegExp(`${workspace}/tasks$`));
    const reminder = page.getByRole("region", { name: format(t.tasks.reminderTitle, { count: 1 }) });
    await expect(reminder.getByText(TASK, { exact: true })).toBeVisible();
    await page.clock.fastForward(61_000);
    await page.reload();
    await expect(reminder.getByText(TASK, { exact: true })).toBeVisible();
    await expect(notice).toHaveCount(0);
  },
);
