// Covers the Lab 1 IdeaBoard-3 case that had no test: adding a note with the add-idea button.
import { format, t } from "@/lib/i18n";
import flowInputs from "@e2e/fixtures/flow-inputs.json";
import { expect, test } from "@e2e/fixtures/test";

const inputs = flowInputs.addNote;

const NOTE = inputs.note;

test(
  "should add a note from the board button into the notes section, outside the idea columns",
  {
    tag: "@IdeaBoard-3",
  },
  async ({ page, team, signIn }) => {
    test.info().annotations.push({
      type: "changed-requirement",
      description: inputs.changedRequirement,
    });
    await signIn(page, team.owner);
    await page.goto(`/w/${team.workspace.id}/board`);

    await page.getByRole("button", { name: t.board.addIdea }).click();
    const dialog = page.getByRole("dialog", { name: t.board.addTitle });
    const kinds = dialog.getByRole("group", { name: t.board.kindLabel });
    await expect(kinds.getByRole("button", { name: t.board.kindIdea })).toHaveAttribute("aria-pressed", "true");
    await kinds.getByRole("button", { name: t.board.kindNote }).click();
    await dialog.getByRole("textbox").fill(NOTE);
    await dialog.getByRole("button", { name: t.board.add, exact: true }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText(format(t.board.pageMeta, { ideas: 0, notes: 1 }))).toBeVisible();
    await expect(page.getByText(NOTE)).toHaveCount(1);
    for (const column of [inputs.discussingColumn, inputs.decidedColumn, inputs.rejectedColumn]) {
      await expect(page.getByRole("region", { name: column }).getByText(NOTE)).toHaveCount(0);
    }
  },
);
