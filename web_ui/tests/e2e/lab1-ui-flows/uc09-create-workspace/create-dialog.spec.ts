// Covers the Lab 1 SharedWorkspace-1 case that had no test: the layout of the create workspace dialog.
import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

test(
  "should show the description, the name, brief and visibility fields and the create button",
  {
    tag: "@SharedWorkspace-1",
  },
  async ({ page, createUser, signIn }) => {
    const user = await createUser("Trang");
    await signIn(page, user);
    await page.goto("/");

    await page.getByRole("navigation", { name: t.workspace.railLabel }).getByRole("button", { name: t.workspace.create }).click();

    const dialog = page.getByRole("dialog", { name: t.workspace.createTitle });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(t.workspace.createDialogDescription)).toBeVisible();
    await expect(dialog.getByLabel(t.workspace.name, { exact: true })).toBeVisible();
    await expect(dialog.getByLabel(new RegExp(`^${t.workspace.brief}`))).toBeVisible();
    await expect(dialog.getByText(t.workspace.visibilityLabel)).toBeVisible();
    await expect(dialog.getByRole("button", { name: t.workspace.createButton })).toBeVisible();
  },
);
