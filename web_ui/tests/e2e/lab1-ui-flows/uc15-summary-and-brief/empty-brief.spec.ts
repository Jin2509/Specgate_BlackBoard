// Covers the Lab 1 Summary-3 case that had no test: the empty sections of the brief when no idea is decided yet.
import { t } from "@/lib/i18n";
import flowInputs from "@e2e/fixtures/flow-inputs.json";
import { expect, test } from "@e2e/fixtures/test";

const inputs = flowInputs.emptyBrief;

test(
  "should show the empty text of the decided, rejected and notes sections",
  { tag: "@Summary-3" },
  async ({ page, team, backendApi, signIn }) => {
    test.info().annotations.push({
      type: "changed-requirement",
      description: inputs.changedRequirement,
    });
    await backendApi.createBoardItem(team.owner, team.workspace, inputs.undecidedIdea);
    await signIn(page, team.member);

    await page.goto(`/w/${team.workspace.id}/brief`);

    await expect(page.getByText(t.brief.noneDecided)).toBeVisible();
    await expect(page.getByText(t.brief.noneRejected)).toBeVisible();
    await expect(page.getByText(t.brief.noNotes)).toBeVisible();
  },
);
