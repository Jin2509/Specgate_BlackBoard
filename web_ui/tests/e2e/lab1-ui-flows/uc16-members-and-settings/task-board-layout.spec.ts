// Covers the Lab 1 TaskBoard cases that had no Playwright test: layout by role, description length, done tasks, deadline labels.
import { format, t } from "@/lib/i18n";
import flowInputs from "@e2e/fixtures/flow-inputs.json";
import { expect, test } from "@e2e/fixtures/test";

const inputs = flowInputs.taskBoardLayout;

const BODY_LENGTH_MAX = 200;
const HOUR_MS = 60 * 60 * 1000;
const OVERDUE_DELAY_MS = 4_000;

test.describe("TaskBoard layout and rules", () => {
  test(
    "should show the owner the counts, the add and lock buttons, the filter, the owner hint and three sections",
    {
      tag: "@TaskBoard-1",
    },
    async ({ page, team, backendApi, signIn }) => {
      await backendApi.createTask(team.owner, team.workspace, inputs.unclaimedTask, { unassigned: true });
      await signIn(page, team.owner);

      await page.goto(`/w/${team.workspace.id}/tasks`);

      await expect(page.getByText(format(t.tasks.pageMeta, { todo: 1, doing: 0, done: 0, mine: 0 }))).toBeVisible();
      await expect(page.getByRole("button", { name: t.tasks.add }).first()).toBeVisible();
      await expect(page.getByRole("button", { name: t.tasks.lock })).toBeVisible();
      await expect(page.getByRole("group", { name: t.tasks.filterLabel })).toBeVisible();
      await expect(page.getByText(t.guide.tasksOwner)).toBeVisible();
      for (const section of [t.tasks.statusTodo, t.tasks.statusDoing, t.tasks.statusDone]) {
        await expect(page.getByRole("region", { name: section })).toBeVisible();
      }
    },
  );

  test(
    "should hide the add and lock buttons from a member and offer the claim button",
    {
      tag: "@TaskBoard-2",
    },
    async ({ page, team, backendApi, signIn }) => {
      await backendApi.createTask(team.owner, team.workspace, inputs.unclaimedTask, { unassigned: true });
      await signIn(page, team.member);

      await page.goto(`/w/${team.workspace.id}/tasks`);

      test.info().annotations.push({
        type: "changed-requirement",
        description: inputs.memberHintChange,
      });
      await expect(page.getByText(t.tasks.memberHint)).toHaveCount(0);
      await expect(page.getByText(t.guide.tasksMember)).toBeVisible();
      await expect(page.getByRole("button", { name: t.tasks.add })).toHaveCount(0);
      await expect(page.getByRole("button", { name: t.tasks.lock })).toHaveCount(0);
      const row = page.getByRole("listitem").filter({ hasText: inputs.unclaimedTask });
      await expect(row.getByRole("button", { name: t.tasks.claim })).toBeVisible();
    },
  );

  test(
    "should refuse an empty description and count up to 200 characters",
    {
      tag: "@TaskBoard-4",
    },
    async ({ page, team, backendApi, signIn }) => {
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/tasks`);
      const openDialog = async () => {
        await page.getByRole("button", { name: t.tasks.add }).first().click();
        const dialog = page.getByRole("dialog", { name: t.tasks.createTitle });
        await expect(dialog).toBeVisible();
        return dialog;
      };

      for (const empty of ["", "   "]) {
        const dialog = await openDialog();
        await dialog.getByLabel(t.tasks.bodyLabel).fill(empty);
        await expect(dialog.getByRole("button", { name: t.tasks.createSubmit })).toBeDisabled();
        await dialog.getByRole("button", { name: t.common.cancel }).click();
      }
      const emptyByApi = await backendApi.call("POST", `/workspaces/${team.workspace.id}/tasks`, {
        token: team.owner.token,
        body: { body: "   " },
      });
      expect([emptyByApi.status(), (await emptyByApi.json()).error.message]).toEqual([400, inputs.emptyTaskError]);

      for (const body of ["A", "b".repeat(BODY_LENGTH_MAX)]) {
        const dialog = await openDialog();
        await dialog.getByLabel(t.tasks.bodyLabel).fill(body);
        await expect(dialog.getByText(format(t.tasks.bodyCounter, { count: body.length, max: BODY_LENGTH_MAX }))).toBeVisible();
        await dialog.getByRole("button", { name: t.tasks.createSubmit }).click();
        await expect(dialog).toBeHidden();
      }

      const dialog = await openDialog();
      const field = dialog.getByLabel(t.tasks.bodyLabel);
      await field.fill("c".repeat(BODY_LENGTH_MAX));
      await field.press("End");
      await field.pressSequentially("d");
      expect((await field.inputValue()).length).toBe(BODY_LENGTH_MAX);
    },
  );

  test(
    "should offer no claim button on a done task and refuse a claim by API",
    {
      tag: "@TaskBoard-10",
    },
    async ({ page, team, backendApi, signIn }) => {
      const task = await backendApi.createTask(team.owner, team.workspace, inputs.finishedTask, { unassigned: true });
      const done = await backendApi.call("PUT", `/workspaces/${team.workspace.id}/tasks/${task.number}/status`, {
        token: team.owner.token,
        body: { status: "done" },
      });
      expect(done.ok(), await done.text()).toBe(true);
      await signIn(page, team.member);

      await page.goto(`/w/${team.workspace.id}/tasks`);

      const row = page
        .getByRole("region", { name: t.tasks.statusDone })
        .getByRole("listitem")
        .filter({ hasText: inputs.finishedTask });
      await expect(row).toBeVisible();
      await expect(row.getByRole("button", { name: t.tasks.claim })).toHaveCount(0);
      const claim = await backendApi.call("POST", `/workspaces/${team.workspace.id}/tasks/${task.number}/claim`, {
        token: team.member.token,
      });
      expect([claim.status(), (await claim.json()).error.message]).toEqual([
        409,
        format(inputs.taskAlreadyDone, { number: task.number }),
      ]);
    },
  );

  test(
    "should label deadlines as later, soon and overdue, and keep a done task's label plain",
    {
      tag: "@TaskBoard-16",
    },
    async ({ page, team, backendApi, signIn }) => {
      const createWithDeadline = async (body: string, dueInMs: number) =>
        backendApi.callJson<{ number: number }>("POST", `/workspaces/${team.workspace.id}/tasks`, {
          token: team.owner.token,
          body: { body, unassigned: true, dueAt: new Date(Date.now() + dueInMs).toISOString() },
        });
      await createWithDeadline(inputs.dueInTwoDays, 48 * HOUR_MS);
      await createWithDeadline(inputs.dueIn23Hours, 23 * HOUR_MS);
      await createWithDeadline(inputs.dueInSeconds, OVERDUE_DELAY_MS);
      const finished = await createWithDeadline(inputs.finishedDueTomorrow, 20 * HOUR_MS);
      await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/tasks/${finished.number}/status`, {
        token: team.owner.token,
        body: { status: "done" },
      });
      await signIn(page, team.owner);
      // The deadline reminder above the board lists the same tasks, so each lookup stays inside its section.
      const taskIn = (section: string, body: string) =>
        page.getByRole("region", { name: section }).getByRole("listitem").filter({ hasText: body }).first();

      await expect
        .poll(
          async () => {
            await page.goto(`/w/${team.workspace.id}/tasks`);
            return taskIn(t.tasks.statusTodo, inputs.dueInSeconds).innerText();
          },
          { timeout: 20_000 },
        )
        .toContain(format(t.tasks.dueOverdue, { time: "" }).trim());

      await expect(taskIn(t.tasks.statusTodo, inputs.dueInTwoDays)).toContainText(format(t.tasks.dueLater, { time: "" }).trim());
      await expect(taskIn(t.tasks.statusTodo, inputs.dueInTwoDays)).not.toContainText(
        format(t.tasks.dueSoon, { time: "" }).trim(),
      );
      await expect(taskIn(t.tasks.statusTodo, inputs.dueIn23Hours)).toContainText(format(t.tasks.dueSoon, { time: "" }).trim());
      await expect(page.getByText(format(t.tasks.overdueMeta, { count: 1 }).trim()).first()).toBeVisible();
      await expect(taskIn(t.tasks.statusDone, inputs.finishedDueTomorrow)).toContainText(
        format(t.tasks.dueDone, { time: "" }).trim(),
      );
      await expect(taskIn(t.tasks.statusDone, inputs.finishedDueTomorrow)).not.toContainText(
        format(t.tasks.dueSoon, { time: "" }).trim(),
      );
    },
  );
});
