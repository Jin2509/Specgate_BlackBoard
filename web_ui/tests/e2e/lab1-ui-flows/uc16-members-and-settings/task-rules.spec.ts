// Checks deadlines, assignment history and task-tree rules across the board and channel.
import { format, t } from "@/lib/i18n";
import backendMessages from "@e2e/fixtures/backend-messages.json";
import { expect, test } from "@e2e/fixtures/test";

test(
  "should refuse past deadlines and announce each expired deadline once",
  { tag: ["@TC-UC16-07", "@TC-UC16-11"] },
  async ({ team, backendApi }) => {
    const tasks = `/workspaces/${team.workspace.id}/tasks`;
    const title = "Hand in the draft";
    const token = team.owner.token;
    const past = await backendApi.call("POST", tasks, {
      token,
      body: { body: title, dueAt: new Date(Date.now() - 60_000).toISOString() },
    });
    expect([past.status(), (await past.json()).error.code]).toEqual([400, "DUE_IN_PAST"]);
    const nextDeadline = () => new Date(Date.now() + 2500).toISOString();
    const task = await backendApi.callJson<{ number: number }>("POST", tasks, {
      token,
      body: { body: title, dueAt: nextDeadline() },
    });
    const countNotices = async () => {
      const channel = await backendApi.callJson<{ messages: Array<{ text: string }> }>(
        "GET",
        `/workspaces/${team.workspace.id}/channels/chung/messages`,
        { token: team.member.token },
      );
      return channel.messages.filter((message) =>
        message.text.includes(format(backendMessages.tasks.overdue, { number: task.number, title })),
      ).length;
    };
    await expect.poll(countNotices).toBe(1);
    await backendApi.callJson("PATCH", `${tasks}/${task.number}`, { token, body: { changeDueAt: true, dueAt: nextDeadline() } });
    expect(await countNotices()).toBe(1);
    await expect.poll(countNotices).toBe(2);
  },
);

test(
  "should release unfinished work and identify the departing member in the channel",
  { tag: "@TC-UC16-12" },
  async ({ team, backendApi }) => {
    const ws = `/workspaces/${team.workspace.id}`;
    const token = team.owner.token;
    const task = await backendApi.createTask(team.owner, team.workspace, "Prepare handover", { unassigned: true });
    await backendApi.callJson("POST", `${ws}/tasks/${task.number}/claim`, { token: team.member.token });
    expect((await backendApi.call("DELETE", `${ws}/members/me`, { token: team.member.token })).status()).toBe(204);
    const board = await backendApi.callJson<{ tasks: Array<{ number: number; assignee: unknown }> }>("GET", `${ws}/tasks`, {
      token,
    });
    expect(board.tasks.find((entry) => entry.number === task.number)?.assignee).toBeNull();
    const channel = await backendApi.callJson<{ messages: Array<{ text: string }> }>("GET", `${ws}/channels/chung/messages`, {
      token,
    });
    expect(channel.messages.at(-1)?.text).toContain("Long");
    expect(channel.messages.at(-1)?.text).toContain(String(task.number));
  },
);

test("should preserve the task tree while a descendant is locked", { tag: "@TC-UC16-13" }, async ({ team, backendApi }) => {
  const path = `/workspaces/${team.workspace.id}/tasks`;
  const token = team.owner.token;
  const create = (body: string, parentNumber?: number) =>
    backendApi.callJson<{ number: number }>("POST", path, { token, body: { body, parentNumber } });
  const root = await create("Project");
  const child = await create("Verification", root.number);
  const leaf = await create("Collect samples", child.number);
  const tooDeep = await backendApi.call("POST", path, { token, body: { body: "Fourth level", parentNumber: leaf.number } });
  expect((await tooDeep.json()).error.code).toBe("TOO_DEEP");
  const lock = (locked: boolean) => backendApi.callJson("PUT", `${path}/${child.number}/lock`, { token, body: { locked } });
  await lock(true);
  const refused = await backendApi.call("DELETE", `${path}/${root.number}`, { token });
  expect((await refused.json()).error.code).toBe("TASK_LOCKED");
  const list = async () =>
    (await backendApi.callJson<{ tasks: Array<{ number: number; parentNumber: number | null }> }>("GET", path, { token })).tasks;
  expect((await list()).map(({ number, parentNumber }) => [number, parentNumber])).toEqual([
    [root.number, null],
    [child.number, root.number],
    [leaf.number, child.number],
  ]);
  await lock(false);
  expect((await backendApi.call("DELETE", `${path}/${root.number}`, { token })).status()).toBe(204);
  expect(await list()).toEqual([]);
});

test(
  "should record reassignment and reject assignment changes to a locked task",
  { tag: "@TC-UC16-15" },
  async ({ page, backendApi, team, createUser, signIn }) => {
    const next = await createUser("Trang");
    await backendApi.addMember(team.owner, team.workspace, next);
    const ws = `/workspaces/${team.workspace.id}`;
    const token = team.owner.token;
    const title = "Write lab one";
    const task = await backendApi.callJson<{ number: number }>("POST", `${ws}/tasks`, {
      token,
      body: { body: title, assigneeId: team.member.id },
    });
    const path = `${ws}/tasks/${task.number}`;
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/tasks`);
    const assignee = page.getByRole("combobox", { name: format(t.tasks.assignTask, { number: task.number }) });
    await expect(assignee).toHaveText(team.member.displayName);
    for (const [user, notice] of [
      [
        next,
        format(backendMessages.tasks.assigned, {
          owner: team.owner.displayName,
          number: task.number,
          name: next.displayName,
          title,
        }),
      ],
      [team.owner, format(backendMessages.tasks.claimed, { name: team.owner.displayName, number: task.number, title })],
    ] as const) {
      const label = user.id === team.owner.id ? format(t.tasks.assigneeMe, { name: user.displayName }) : user.displayName;
      await assignee.click();
      await page.getByRole("option", { name: label, exact: true }).click();
      await expect(assignee).toHaveText(label);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await expect(page.getByText(notice, { exact: true })).toBeVisible();
      await page.goto(`/w/${team.workspace.id}/tasks`);
    }
    await backendApi.callJson("PUT", `${path}/lock`, { token, body: { locked: true } });
    await page.reload();
    await expect(assignee).toBeHidden();
    const refused = await backendApi.call("PATCH", path, { token, body: { assigneeId: team.member.id, changeAssignee: true } });
    expect((await refused.json()).error.code).toBe("TASK_LOCKED");
  },
);

test(
  "should let members add a note to a subtask while the board is locked",
  { tag: "@TC-UC16-22" },
  async ({ page, team, backendApi, signIn }) => {
    const workspace = `/w/${team.workspace.id}`;
    const tasks = `/workspaces/${team.workspace.id}/tasks`;
    const parent = await backendApi.createTask(team.owner, team.workspace, "Verify the implementation", { unassigned: true });
    const child = await backendApi.callJson<{ number: number }>("POST", tasks, {
      token: team.owner.token,
      body: { body: "Run smoke checks", parentNumber: parent.number },
    });
    await backendApi.callJson("PUT", `${tasks}/lock`, { token: team.owner.token, body: { locked: true } });
    const note = "The first smoke check passes.";
    const thread = page.getByRole("group", {
      name: format(t.comments.label, { target: format(t.comments.task, { number: child.number }) }),
    });
    await signIn(page, team.member);
    await page.goto(`${workspace}/tasks`);
    await expect(page.getByText(t.tasks.lockedNotice)).toBeVisible();
    await thread.getByRole("button", { name: t.comments.add }).click();
    await thread.getByRole("textbox").fill(note);
    await thread.getByRole("button", { name: t.comments.save }).click();
    await expect(thread.getByText(note)).toBeVisible();

    await signIn(page, team.owner);
    await page.goto(`${workspace}/tasks`);
    await expect(thread.getByRole("listitem").filter({ hasText: note })).toContainText(team.member.displayName);
  },
);
