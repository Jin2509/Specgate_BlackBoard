// Covers the UC14 main flow: adding an idea with /idea and seeing it under discussion.
import { format, t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test.describe("UC14 idea board", () => {
  test("should add an idea with /idea and show it under discussion", { tag: "@TC-UC14-01" }, async ({ page, team, signIn }) => {
    await signIn(page, team.member);
    await page.goto(`/w/${team.workspace.id}/c/chung`);

    await page.getByLabel(t.channel.messageLabel).fill("/idea Use HumanEval plus as the main dataset");
    await page.getByLabel(t.channel.messageLabel).press("Enter");
    const confirm = page.getByRole("dialog", { name: t.board.confirmAddTitle });
    await confirm.getByRole("button", { name: t.board.confirmAdd }).click();
    const notice = page.getByText(/#\d+.*Use HumanEval plus as the main dataset/).first();
    await expect(notice).toBeVisible();
    const number = (await notice.innerText()).match(/#\d+/)![0];
    await page.goto(`/w/${team.workspace.id}/board`);

    const column = page.getByRole("region", { name: format(t.board.columnLabel, { status: t.status.discussing }) });
    await expect(column).toContainText("Use HumanEval plus as the main dataset");
    await expect(column).toContainText(number);
    // A member opens the idea to comment; only the owner gets the decision button.
    await column.getByRole("button", { name: /Use HumanEval plus as the main dataset/ }).click();
    const post = page.getByRole("dialog");
    await expect(post.getByRole("textbox", { name: t.comments.writeComment })).toBeVisible();
    await expect(post.getByRole("button", { name: t.board.decide, exact: true })).toHaveCount(0);
  });
});
