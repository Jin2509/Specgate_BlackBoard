// Covers the Lab 1 UIBasic cases that had no test: the workspace rail, the light and dark theme, and the phone layout.
import type { Locator, Page } from "@playwright/test";

import { t } from "@/lib/i18n";
import flowInputs from "@e2e/fixtures/flow-inputs.json";
import { expect, test } from "@e2e/fixtures/test";

const inputs = flowInputs.railAndTheme;

const PHONE_VIEWPORT = { width: 390, height: 844 };

async function readTheme(page: Page): Promise<string | undefined> {
  return page.evaluate(() => document.documentElement.dataset.theme);
}

async function readBackground(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor);
}

async function hasHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}

async function expectInsideViewport(locator: Locator, viewportWidth: number): Promise<void> {
  const box = await locator.boundingBox();
  expect(box, "the element must be rendered").not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewportWidth + 1);
}

test.describe("UIBasic rail, theme and layout", () => {
  test(
    "should list every rail entry, name it on hover and go home from the logo",
    { tag: "@UIBasic-7" },
    async ({ page, team, signIn }) => {
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      // The Next.js dev tools button only exists under `next dev` and sits on top of the bottom rail entry.
      await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
      const rail = page.getByRole("navigation", { name: t.workspace.railLabel });

      const entries: Array<{ locator: Locator; tooltip: string }> = [
        { locator: rail.getByRole("link", { name: t.workspace.personalTitle }), tooltip: t.workspace.personalTitle },
        { locator: rail.getByRole("link", { name: team.workspace.name }), tooltip: team.workspace.name },
        { locator: rail.getByRole("button", { name: t.workspace.create }), tooltip: t.workspace.createTitle },
        { locator: rail.getByRole("button", { name: t.workspace.enterCode }), tooltip: t.workspace.enterCodeTitle },
        { locator: rail.getByRole("link", { name: t.workspace.explore }), tooltip: t.workspace.exploreTitle },
      ];
      await expect(rail.getByRole("link", { name: t.workspace.homeLink })).toBeVisible();
      for (const entry of entries) {
        // Radix keeps a tooltip open while the pointer crosses toward it, so the pointer moves in steps like a real mouse.
        await page.mouse.move(PHONE_VIEWPORT.width * 2, PHONE_VIEWPORT.height / 2, { steps: 10 });
        await expect(page.locator('[data-slot="tooltip-content"]')).toHaveCount(0);
        await entry.locator.hover();
        await expect(page.locator('[data-slot="tooltip-content"]').filter({ hasText: entry.tooltip })).toBeVisible();
      }

      await rail.getByRole("link", { name: t.workspace.homeLink }).click();
      await expect(page).toHaveURL(/\/$/);
    },
  );

  test(
    "should switch to the light theme, keep it after a reload and switch back",
    { tag: "@UIBasic-9" },
    async ({ page, team, signIn }) => {
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      const darkBackground = await readBackground(page);

      await page.getByRole("button", { name: t.common.themeToLight }).click();
      expect(await readTheme(page)).toBe("light");
      expect(await readBackground(page)).not.toBe(darkBackground);
      await expect(page.getByRole("button", { name: t.common.themeToDark })).toBeVisible();

      await page.reload();
      expect(await readTheme(page)).toBe("light");

      await page.getByRole("button", { name: t.common.themeToDark }).click();
      expect(await readTheme(page)).toBe("dark");
      expect(await readBackground(page)).toBe(darkBackground);
    },
  );

  test(
    "should keep the sign-in page dark and bring the chosen light theme back after signing in",
    { tag: "@UIBasic-10" },
    async ({ page, team, signIn }) => {
      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await page.getByRole("button", { name: t.common.themeToLight }).click();

      await page.getByRole("button", { name: t.auth.signOut }).click();
      await expect(page).toHaveURL(/\/login/);
      await expect(page.locator('main[data-theme="dark"]')).toBeVisible();

      await signIn(page, team.owner);
      await page.goto(`/w/${team.workspace.id}/c/chung`);
      expect(await readTheme(page)).toBe("light");
    },
  );

  test(
    "should fit a 390 px phone screen in the channel and on the task board",
    { tag: "@UIBasic-11" },
    async ({ page, team, backendApi, signIn }) => {
      await backendApi.createMessage(team.member, team.workspace, inputs.channelMessageOnPhone);
      await backendApi.createTask(team.owner, team.workspace, inputs.runnerTask, { unassigned: true });
      await page.setViewportSize(PHONE_VIEWPORT);
      await signIn(page, team.owner);

      await page.goto(`/w/${team.workspace.id}/c/chung`);
      await expect(page.getByText(inputs.channelMessageOnPhone)).toBeVisible();
      expect(await hasHorizontalScroll(page)).toBe(false);
      const composer = page.getByRole("textbox").last();
      await expect(composer).toBeInViewport();
      const composerBox = await composer.boundingBox();
      expect(composerBox!.y + composerBox!.height).toBeGreaterThan(PHONE_VIEWPORT.height / 2);

      await page.goto(`/w/${team.workspace.id}/tasks`);
      await expect(page.getByText(inputs.runnerTask)).toBeVisible();
      expect(await hasHorizontalScroll(page)).toBe(false);
      for (const button of await page.getByRole("main").getByRole("button").all()) {
        if (await button.isVisible()) {
          await expectInsideViewport(button, PHONE_VIEWPORT.width);
        }
      }
    },
  );
});
