// Covers the UC11 main flow: the owner rejects a join request and it is recorded in the history.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC11 approve join requests", () => {
  test(
    "should reject a request and record it in the history",
    { tag: "@TC-UC11-01" },
    async ({ page, team, backendApi, createUser, signIn }) => {
      const applicant = await createUser("Refused");
      await backendApi.createJoinRequest(applicant, team.workspace.joinCode);
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/requests`);

      await page.getByRole("button", { name: t.requests.reject }).click();

      await expect(page.getByRole("cell", { name: t.requests.rejected }).first()).toBeVisible();
    },
  );
});
