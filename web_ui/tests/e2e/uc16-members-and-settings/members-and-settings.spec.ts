// Covers the UC16 main flow: the owner saves a new workspace brief and an empty one is refused.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

test.describe("UC16 members and workspace settings", () => {
  test(
    "should let the owner save a new brief and refuse an empty one",
    { tag: "@TC-UC16-01" },
    async ({ page, team, backendApi, signIn }) => {
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/settings`);

      await page.getByRole("textbox", { name: t.settings.brief }).fill("Pick a verification tool");
      await page.getByRole("button", { name: t.settings.saveBrief }).click();
      const empty = await backendApi.call("PATCH", `/workspaces/${team.workspace.id}`, {
        token: team.owner.token,
        body: { brief: " " },
      });

      await expect(page.getByText(t.settings.saved).first()).toBeVisible();
      expect([empty.status(), (await empty.json()).error.code]).toEqual([400, "MISSING_FIELDS"]);
    },
  );
});
