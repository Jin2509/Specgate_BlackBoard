// Covers the UC18 web screen: create a token, see it once, find it listed by prefix, then revoke it.
import { t } from "@/lib/i18n";

import { expect, test } from "../fixtures/test";

interface ListedToken {
  name: string;
  prefix: string;
  revokedAt: string | null;
}

test.describe("UC18 MCP access token screen", () => {
  test(
    "should create a token on the web, show it once and revoke it from the list",
    { tag: "@TC-UC18-02" },
    async ({ page, backendApi, createUser, signIn }) => {
      const user = await createUser("Tokenscreen");
      await signIn(page, user);
      await page.goto(`/w/${user.personalWorkspaceId}/chat/tokens`);

      await page.getByLabel(t.accessTokens.nameLabel).fill("Claude Code on laptop");
      await page.getByRole("button", { name: t.accessTokens.create }).click();
      const shownToken = await page.getByTestId("access-token-value").textContent();
      expect(shownToken).toMatch(/^sgt_/);

      await page.getByRole("button", { name: t.accessTokens.savedIt }).click();
      await expect(page.getByTestId("access-token-value")).toHaveCount(0);
      const list = page.getByRole("list", { name: t.accessTokens.listLabel });
      await expect(list.getByText("Claude Code on laptop")).toBeVisible();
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
});
