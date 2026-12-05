// Verifies assignment, claim, lock and progress actions against the shared workspace board.
import { format, t } from "@/lib/i18n";

import backendMessages from "../fixtures/backend-messages.json";
import { expect, test } from "../fixtures/test";

const TASK = "Build the runner";

test(
  "should let a member claim and release an available task",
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
    },
  );
}
