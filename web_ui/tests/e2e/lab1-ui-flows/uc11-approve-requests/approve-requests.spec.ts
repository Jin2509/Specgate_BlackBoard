// Covers UC11: the owner approving or rejecting join requests, the history, repeats and non-owner access.
import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC11 approve join requests", () => {
  test("should approve a request and make the applicant a member", async ({ page, team, backendApi, createUser, signIn }) => {
    const applicant = await createUser("Approved");
    await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/requests`);

    await expect(page.getByText(applicant.displayName).first()).toBeVisible();
    await page.getByRole("button", { name: t.requests.approve }).click();

    await expect(page.getByText(t.requests.noPending)).toBeVisible();
    const members = await backendApi.callJson<Array<{ user: { id: string } }>>(
      "GET",
      `/workspaces/${team.workspace.id}/members`,
      {
        token: team.owner.token,
      },
    );
    expect(members.map((member) => member.user.id)).toContain(applicant.id);
  });

  test(
    "should reject a request and record it in the history",
    { tag: "@TC-UC11-01" },
    async ({ page, team, backendApi, createUser, signIn }) => {
      const applicant = await createUser("Refused");
      await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/requests`);

      await page.getByRole("button", { name: t.requests.reject }).click();

      const historyRow = page.getByRole("row").filter({ hasText: applicant.displayName });
      await expect(historyRow.getByRole("cell", { name: t.requests.rejected })).toBeVisible();
      await page.reload();
      await expect(historyRow.getByRole("cell", { name: t.requests.rejected })).toBeVisible();
    },
  );

  test("should not process a request twice", async ({ team, backendApi, createUser }) => {
    const applicant = await createUser("Double");
    const joinRequest = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
    await backendApi.updateJoinRequest(team.owner, joinRequest.id, "approved");

    const again = await backendApi.call("PATCH", `/join-requests/${joinRequest.id}`, {
      token: team.owner.token,
      body: { status: "rejected" },
    });

    expect([again.status(), (await again.json()).error.code]).toEqual([409, "NOT_PENDING"]);
  });

  test("should not approve a request the applicant cancelled", async ({ team, backendApi, createUser }) => {
    const applicant = await createUser("Withdrawn");
    const joinRequest = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
    await backendApi.updateJoinRequest(applicant, joinRequest.id, "cancelled");

    const response = await backendApi.call("PATCH", `/join-requests/${joinRequest.id}`, {
      token: team.owner.token,
      body: { status: "approved" },
    });

    expect(response.status()).toBe(409);
  });

  test("should refuse a member who tries to approve", async ({ team, backendApi, createUser }) => {
    const applicant = await createUser("Sneaky");
    const joinRequest = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);

    const response = await backendApi.call("PATCH", `/join-requests/${joinRequest.id}`, {
      token: team.member.token,
      body: { status: "approved" },
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([403, "FORBIDDEN"]);
  });

  test(
    "should send a member who opens the requests page back to #chung",
    { tag: "@TC-UC11-02" },
    async ({ page, team, signIn }) => {
      await signIn(page, team.member);

      await page.goto(`/w/${team.workspace.id}/requests`);

      await expect(page).toHaveURL(new RegExp(`/w/${team.workspace.id}/c/chung`));
    },
  );

  test("should give a temporary name when the applicant's name is taken", async ({ team, backendApi }) => {
    const namesake = await backendApi.createUser(`namesake-${Date.now()}@example.test`, team.owner.displayName);
    await backendApi.addMember(team.owner, team.workspace, namesake);

    const members = await backendApi.callJson<Array<{ user: { id: string; displayName: string }; needsNickname: boolean }>>(
      "GET",
      `/workspaces/${team.workspace.id}/members`,
      { token: team.owner.token },
    );

    const joined = members.find((member) => member.user.id === namesake.id);
    expect(joined?.user.displayName).toBe(`${team.owner.displayName} 2`);
    expect(joined?.needsNickname).toBe(true);
  });

  test("should let a rejected applicant ask again", async ({ team, backendApi, createUser }) => {
    const applicant = await createUser("Retry");
    const first = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
    await backendApi.updateJoinRequest(team.owner, first.id, "rejected");

    const second = await backendApi.createJoinRequest(applicant, team.workspace.joinCode);

    expect(second.id).not.toBe(first.id);
  });
});
