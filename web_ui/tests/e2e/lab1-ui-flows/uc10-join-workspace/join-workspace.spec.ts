// Covers UC10: asking to join by code or from Explore, the waiting page, wrong codes, repeats and rejections.
import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC10 join a shared workspace", () => {
  test("should accept a code typed in lower case with spaces and open the waiting page", async ({
    page,
    team,
    createUser,
    signIn,
  }) => {
    const applicant = await createUser("Applicant");
    await signIn(page, applicant);
    await page.goto("/");

    await page.getByRole("button", { name: t.workspace.enterCode }).click();
    const spacedCode = `${team.workspace.joinCode.slice(0, 3)} ${team.workspace.joinCode.slice(3)}`.toLowerCase();
    await page.locator("#join-code").fill(spacedCode);
    await page.getByRole("button", { name: t.join.joinButton }).click();

    await expect(page).toHaveURL(/\/join\//);
    await expect(page.getByText(t.join.statusPendingTitle).first()).toBeVisible();
  });

  test(
    "should move the waiting page into the workspace once the owner approves",
    { tag: "@TC-UC10-01" },
    async ({ page, team, backendApi, createUser, signIn }) => {
      const applicant = await createUser("Patient");
      const joinRequest = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
      await signIn(page, applicant);
      await page.goto(`/join/${joinRequest.id}`);
      await page.waitForLoadState("networkidle");

      await backendApi.updateJoinRequest(team.owner, joinRequest.id, "approved");

      await expect(page).toHaveURL(new RegExp(`/w/${team.workspace.id}/c/chung`), { timeout: 20_000 });
    },
  );

  test("should reject a malformed code and an unknown code", { tag: "@TC-UC10-02" }, async ({ team, backendApi, createUser }) => {
    const applicant = await createUser("Typo");

    const malformed = await backendApi.call("POST", "/join-requests", { token: applicant.token, body: { code: "ABC" } });
    const unknownCode = team.workspace.joinCode === "ZZZZZZZ" ? "YYYYYYY" : "ZZZZZZZ";
    const unknown = await backendApi.call("POST", "/join-requests", { token: applicant.token, body: { code: unknownCode } });

    expect([malformed.status(), (await malformed.json()).error.code]).toEqual([400, "INVALID_CODE"]);
    expect([unknown.status(), (await unknown.json()).error.code]).toEqual([404, "INVALID_CODE"]);
  });

  test("should reject the old code after the owner rotates it", async ({ team, backendApi, createUser }) => {
    const applicant = await createUser("Late");
    await backendApi.callJson("PUT", `/workspaces/${team.workspace.id}/join-code`, { token: team.owner.token });

    const response = await backendApi.call("POST", "/join-requests", {
      token: applicant.token,
      body: { code: team.workspace.joinCode },
    });

    expect(response.status()).toBe(404);
  });

  test("should update the pending request instead of creating a second one", async ({ team, backendApi, createUser }) => {
    const applicant = await createUser("Twice");
    const first = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);

    const second = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
    const pending = await backendApi.callJson<{ pending: unknown[] }>("GET", `/workspaces/${team.workspace.id}/join-requests`, {
      token: team.owner.token,
    });

    expect(second.id).toBe(first.id);
    expect(pending.pending).toHaveLength(1);
  });

  test("should send a member who enters the code straight into the workspace", async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto("/");

    await page.getByRole("button", { name: t.workspace.enterCode }).click();
    await page.locator("#join-code").fill(team.workspace.joinCode);
    await page.getByRole("button", { name: t.join.joinButton }).click();

    await expect(page).toHaveURL(new RegExp(`/w/${team.workspace.id}/c/chung`));
  });

  test("should show the rejection on the waiting page", async ({ page, team, backendApi, createUser, signIn }) => {
    const applicant = await createUser("Declined");
    const joinRequest = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
    await backendApi.updateJoinRequest(team.owner, joinRequest.id, "rejected");
    await signIn(page, applicant);

    await page.goto(`/join/${joinRequest.id}`);

    await expect(page.getByText(t.join.statusRejectedTitle).first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: t.join.findOther }).or(page.getByRole("button", { name: t.join.findOther })),
    ).toBeVisible();
  });

  test("should cancel a pending request from the waiting page", async ({ page, team, backendApi, createUser, signIn }) => {
    const applicant = await createUser("Changed");
    const joinRequest = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
    await signIn(page, applicant);
    await page.goto(`/join/${joinRequest.id}`);

    await page.getByRole("button", { name: t.join.cancelRequest }).click();

    await expect(page).toHaveURL(new RegExp(`/w/${applicant.personalWorkspaceId}`));
    const pending = await backendApi.callJson<{ pending: unknown[] }>("GET", `/workspaces/${team.workspace.id}/join-requests`, {
      token: team.owner.token,
    });
    expect(pending.pending).toHaveLength(0);
  });

  test(
    "should find a discoverable workspace on Explore and send a request with a message",
    { tag: "@TC-UC10-03" },
    async ({ page, backendApi, createUser, signIn, uniqueId }) => {
      const owner = await createUser("Host");
      const open = await backendApi.createWorkspace(owner, { name: `Open team ${uniqueId}`, visibility: "discoverable" });
      const applicant = await createUser("Explorer");
      await signIn(page, applicant);
      await page.goto(`/w/${applicant.personalWorkspaceId}/explore`);

      await page.getByLabel(t.join.searchLabel).fill(`Open team ${uniqueId}`);
      await page.getByRole("button", { name: format(t.join.joinNowLabel, { name: `Open team ${uniqueId}` }) }).click();
      const dialog = page.getByRole("dialog", { name: format(t.join.askToJoin, { name: open.name }) });
      await dialog.getByLabel(t.join.messageLabel).fill("I can run the benchmarks");
      await dialog.getByRole("button", { name: t.join.sendRequest }).click();

      await expect(page).toHaveURL(/\/join\//);
      const pending = await backendApi.callJson<{ pending: Array<{ message: string }> }>(
        "GET",
        `/workspaces/${open.id}/join-requests`,
        {
          token: owner.token,
        },
      );
      expect(pending.pending).toHaveLength(1);
      expect(pending.pending[0].message).toBe("I can run the benchmarks");
    },
  );

  test(
    "should update one pending request and let the owner read the full message",
    { tag: "@TC-UC10-04" },
    async ({ page, backendApi, createUser, signIn, uniqueId }) => {
      const owner = await createUser("Host");
      const applicant = await createUser("Editor");
      const workspace = await backendApi.createWorkspace(owner, { name: `Open team ${uniqueId}`, visibility: "discoverable" });
      const original = "I can help with the report.";
      const updated = "I can help check the whole report and run the regression tests. ".repeat(5) + "I can start on Friday.";
      const request = await backendApi.callJson<{ id: string }>("POST", "/join-requests", {
        token: applicant.token,
        body: { workspaceId: workspace.id, message: original },
      });
      const explore = `/w/${applicant.personalWorkspaceId}/explore`;

      await signIn(page, applicant);
      await page.goto(explore);
      await page.getByLabel(t.join.searchLabel).fill(workspace.name);
      const card = page.getByRole("article", { name: workspace.name });
      await card.getByRole("link", { name: t.join.viewRequest }).click();
      await expect(page).toHaveURL(new RegExp(`/join/${request.id}$`));
      await expect(page.getByText(t.join.statusPendingTitle).first()).toBeVisible();

      await page.goto(explore);
      await page.getByLabel(t.join.searchLabel).fill(workspace.name);
      await card.getByRole("button", { name: t.join.editMessage }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(t.join.messageLabel).fill("Discard this update");
      await dialog.getByRole("button", { name: t.common.cancel }).click();
      await expect(dialog).toBeHidden();
      const listRequests = () =>
        backendApi.callJson<{ pending: Array<{ id: string; message: string }> }>(
          "GET",
          `/workspaces/${workspace.id}/join-requests`,
          { token: owner.token },
        );
      expect((await listRequests()).pending).toMatchObject([{ id: request.id, message: original }]);

      await card.getByRole("button", { name: t.join.editMessage }).click();
      await dialog.getByLabel(t.join.messageLabel).fill(updated);
      await dialog.getByRole("button", { name: t.join.updateMessage }).click();
      await expect(page).toHaveURL(new RegExp(`/join/${request.id}$`));
      expect((await listRequests()).pending).toMatchObject([{ id: request.id, message: updated }]);

      await signIn(page, owner);
      await page.goto(`/w/${workspace.id}/requests`);
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: t.common.showMore, exact: true }).click();
      const ending = page.getByText("I can start on Friday.");
      await expect(ending).toBeVisible();
      await page.getByRole("button", { name: t.common.showLess, exact: true }).click();
      await expect(ending).toBeHidden();
    },
  );

  test("should hide a hidden workspace from Explore", async ({ page, team, createUser, signIn }) => {
    const applicant = await createUser("Seeker");
    await signIn(page, applicant);
    await page.goto(`/w/${applicant.personalWorkspaceId}/explore`);

    await page.getByLabel(t.join.searchLabel).fill(team.workspace.name);

    await expect(
      page
        .getByText(format(t.join.noMatch, { query: team.workspace.name }))
        .or(page.getByText(t.join.noOpenWorkspaces))
        .first(),
    ).toBeVisible();
  });
});
