// Covers the UC18 main flow: a new MCP access token is shown once and only its name is listed afterwards.
import { expect, test } from "@e2e/fixtures/test";

interface ListedToken {
  id: string;
  name: string;
  token?: string;
}

test.describe("UC18 MCP access tokens", () => {
  test(
    "should show the token once and list only its name afterwards",
    { tag: "@TC-UC18-01" },
    async ({ backendApi, createUser }) => {
      const user = await createUser("Tokenmaker");

      const created = await backendApi.createToken(user, "Claude Code on laptop");
      const listing = await backendApi.callJson<ListedToken[]>("GET", "/me/tokens", { token: user.token });

      expect(created.token).toMatch(/^sgt_/);
      expect(listing.map((row) => row.name)).toEqual(["Claude Code on laptop"]);
      expect(JSON.stringify(listing)).not.toContain(created.token);
    },
  );
});
