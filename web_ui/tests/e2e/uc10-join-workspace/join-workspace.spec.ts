// Covers the UC10 main flow: the waiting page moves into the workspace once the owner approves.
import { expect, test } from "../fixtures/test";

test.describe("UC10 join a shared workspace", () => {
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
});
