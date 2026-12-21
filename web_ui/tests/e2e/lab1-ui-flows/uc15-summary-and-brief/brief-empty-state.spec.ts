// Covers the Lab 1 Summary-2 case: the brief of a workspace without any idea shows the empty state for owner and member.
import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test(
  "should show the empty brief text for the owner and for a member when the board has no idea",
  {
    tag: "@Summary-2",
  },
  async ({ page, team, signIn }) => {
    const emptyTitle = format(t.brief.emptyTitle, { name: team.workspace.name });

    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/brief`);
    await expect(page.getByText(emptyTitle)).toBeVisible();
    await expect(page.getByText(t.brief.emptyOwner)).toBeVisible();

    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/brief`);
    await expect(page.getByText(emptyTitle)).toBeVisible();
    await expect(page.getByText(t.brief.emptyMember)).toBeVisible();
  },
);
