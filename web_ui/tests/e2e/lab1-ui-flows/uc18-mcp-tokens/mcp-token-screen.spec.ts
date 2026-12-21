// Covers the UC18 web screen: create a token, see it once, find it listed by prefix, then revoke it.
import { format, t } from "@/lib/i18n";
import { connectMcp } from "@e2e/fixtures/mcp-client";
import { expect, test } from "@e2e/fixtures/test";

interface ListedToken {
  name: string;
  prefix: string;
  revokedAt: string | null;
}

test.describe("UC18 MCP access token screen", () => {
  // The first visit to /chat/tokens compiles the route inside the run; on a slow disk that alone outlives the 60 s default.
  test.beforeEach(() => test.setTimeout(180_000));

  test(
    "should create a token on the web, show it once and revoke it from the list",
    { tag: ["@TC-UC18-01", "@TC-UC18-03"] },
    async ({ page, backendApi, createUser, signIn }) => {
      const user = await createUser("Tokenscreen");
      await signIn(page, user);
      await page.goto(`/w/${user.personalWorkspaceId}/chat/tokens`);

      const tokenName = "Claude Code on laptop";
      await page
        .getByRole("button", { name: format(t.mcpGuide.goToStep, { number: 1, title: t.mcpGuide.steps.createToken.title }) })
        .click();
      await page.getByLabel(t.accessTokens.nameLabel).fill(tokenName);
      await page.getByRole("button", { name: t.accessTokens.create, exact: true }).click();
      const save = page.getByRole("button", {
        name: format(t.mcpGuide.goToStep, { number: 2, title: t.mcpGuide.steps.saveToken.title }),
      });
      await expect(save).toHaveAttribute("aria-current", "step");
      const plaintext = page.getByTestId("access-token-value");
      await expect(plaintext).toHaveText(/^sgt_/);
      await expect(page.getByText(t.accessTokens.shownOnce)).toBeVisible();
      const shownToken = await plaintext.textContent();

      await page.reload();
      await page.waitForLoadState("networkidle");
      await save.click();
      await expect(page.getByText(t.mcpGuide.noFreshToken)).toBeVisible();
      await expect(plaintext).toHaveCount(0);
      const list = page.getByRole("list", { name: t.accessTokens.listLabel });
      await expect(list.getByText(tokenName)).toBeVisible();
      await expect(page.getByText(shownToken ?? "")).toHaveCount(0);

      await list.getByRole("button", { name: t.accessTokens.revoke }).click();
      await page.getByRole("dialog").getByRole("button", { name: t.accessTokens.revoke }).click();
      await expect(list.getByText(t.accessTokens.revoked)).toBeVisible();

      const listing = await backendApi.callJson<ListedToken[]>("GET", "/me/tokens", { token: user.token });
      expect(listing).toHaveLength(1);
      expect(shownToken?.startsWith(listing[0].prefix)).toBe(true);
      expect(listing[0].revokedAt).not.toBeNull();
    },
  );

  test(
    "should keep the create step open and validate an empty token name",
    { tag: "@TC-UC18-02" },
    async ({ page, createUser, signIn, backendApi }) => {
      const user = await createUser("Blanktoken");
      await signIn(page, user);
      await page.goto(`/w/${user.personalWorkspaceId}/chat/tokens`);
      const step = page.getByRole("button", {
        name: format(t.mcpGuide.goToStep, { number: 1, title: t.mcpGuide.steps.createToken.title }),
      });
      await step.click();
      const name = page.getByLabel(t.accessTokens.nameLabel);
      await expect(name).toHaveValue("");
      await page.getByRole("button", { name: t.accessTokens.create, exact: true }).click();
      await expect(step).toHaveAttribute("aria-current", "step");
      await expect(name).toBeFocused();
      expect(await name.evaluate((field: HTMLInputElement) => field.validity.valueMissing)).toBe(true);
      await expect(page.getByText(t.accessTokens.empty)).toBeVisible();
      expect(await backendApi.callJson<ListedToken[]>("GET", "/me/tokens", { token: user.token })).toEqual([]);
    },
  );

  test(
    "should clear revoked tokens while keeping the active token usable",
    { tag: "@TC-UC18-07" },
    async ({ page, request, backendApi, createUser, signIn }) => {
      const user = await createUser("Cleanup");
      const activeName = "Active test token";
      const revokedName = "Revoked test token";
      const active = await backendApi.createToken(user, activeName);
      const revoked = await backendApi.createToken(user, revokedName);
      expect((await backendApi.call("DELETE", `/me/tokens/${revoked.id}`, { token: user.token })).ok()).toBe(true);
      await signIn(page, user);
      await page.goto(`/w/${user.personalWorkspaceId}/chat/tokens`);
      await page.waitForLoadState("networkidle");
      const list = page.getByRole("list", { name: t.accessTokens.listLabel });
      const remove = page.getByRole("button", { name: format(t.accessTokens.deleteRevoked, { count: 1 }) });
      const dialog = page.getByRole("dialog", { name: format(t.accessTokens.deleteRevokedTitle, { count: 1 }) });
      await remove.click();
      await dialog.getByRole("button", { name: t.common.cancel }).click();
      await expect(list.getByText(activeName, { exact: true })).toBeVisible();
      await expect(list.getByText(revokedName, { exact: true })).toBeVisible();

      await remove.click();
      await dialog.getByRole("button", { name: t.accessTokens.deleteRevokedConfirm }).click();
      await expect(list.getByText(revokedName, { exact: true })).toBeHidden();
      await page.reload();
      await expect(list.getByText(activeName, { exact: true })).toBeVisible();
      await expect(list.getByText(revokedName, { exact: true })).toBeHidden();
      const mcp = await connectMcp(request, active.token);
      expect((await mcp.callTool("whoami")).json?.user).toMatchObject({ displayName: user.displayName });
    },
  );

  test(
    "should guide a member through MCP setup and work with the newly created token",
    { tag: "@TC-UC18-06" },
    async ({ page, request, team, signIn }) => {
      await signIn(page, team.member);
      await page.goto(`/w/${team.member.personalWorkspaceId}/chat/tokens`);
      await page.getByLabel(t.accessTokens.nameLabel).fill("Guide verification");
      await page.getByRole("button", { name: t.accessTokens.create, exact: true }).click();
      const plaintext = page.getByTestId("access-token-value");
      await expect(plaintext).toHaveText(/^sgt_/);
      const token = await plaintext.innerText();
      await page.getByRole("button", { name: t.mcpGuide.shells.windows }).click();
      await expect(page.getByText(t.mcpGuide.openTerminal.windows)).toBeVisible();

      await page.getByRole("button", { name: t.accessTokens.savedIt }).click();
      const harness = page.getByRole("group", { name: t.mcpGuide.harnessLabel });
      const claudeCode = harness.getByRole("button", { name: t.mcpGuide.harnesses.claudeCode, exact: true });
      await claudeCode.click();
      await expect(claudeCode).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByText(t.mcpGuide.verifyHints.claudeCode)).toBeVisible();
      await page.getByRole("button", { name: t.mcpGuide.pastedIt }).click();
      await expect(page.getByText(t.mcpGuide.samplePrompts[0])).toBeVisible();

      const mcp = await connectMcp(request, token);
      expect((await mcp.callTool("whoami")).json?.user).toMatchObject({ displayName: team.member.displayName });
      expect((await mcp.callTool("list_workspaces")).text).toContain(team.workspace.name);
      await page.getByRole("button", { name: t.mcpGuide.finish }).click();
      await expect(page.getByText(t.mcpGuide.doneTip)).toBeVisible();
    },
  );
});
