// Covers the UC18 token lifecycle: a token belongs to one person, and it outlives the browser session but not revocation.
import { connectMcp } from "@e2e/fixtures/mcp-client";
import text from "@e2e/fixtures/mcp-text.json";
import { expect, test } from "@e2e/fixtures/test";

interface ListedToken {
  id: string;
  name: string;
  revokedAt: string | null;
}

test.describe("UC18 token lifecycle", () => {
  test(
    "should not let one person revoke another person's token",
    { tag: "@TC-UC18-04" },
    async ({ backendApi, request, createUser }) => {
      const lan = await createUser("Lan");
      const long = await createUser("Long");
      const lanToken = await backendApi.createToken(lan, "Claude Code of Lan");

      const refused = await backendApi.call("DELETE", `/me/tokens/${lanToken.id}`, { token: long.token });
      expect(refused.status()).toBe(404);
      const body = JSON.stringify(await refused.json()).toLowerCase();
      expect(body).toContain(text.notFound);
      expect(body).not.toContain(lanToken.id);

      const listing = await backendApi.callJson<ListedToken[]>("GET", "/me/tokens", { token: lan.token });
      expect(listing.map((row) => row.name)).toContain("Claude Code of Lan");
      expect(listing.find((row) => row.id === lanToken.id)?.revokedAt).toBeNull();

      const mcp = await connectMcp(request, lanToken.token);
      expect((await mcp.callTool("whoami")).json?.user).toMatchObject({ displayName: lan.displayName });
    },
  );

  test(
    "should keep the token working after a web sign-out and stop it on revocation",
    { tag: "@TC-UC18-05" },
    async ({ backendApi, request, createUser }) => {
      const lan = await createUser("Lan");
      const created = await backendApi.createToken(lan, "Laptop of Lan");

      const before = await connectMcp(request, created.token);
      expect((await before.callTool("whoami")).json?.user).toMatchObject({ displayName: lan.displayName });

      expect((await backendApi.call("DELETE", "/auth/session", { token: lan.token })).status()).toBe(204);

      const afterSignOut = await connectMcp(request, created.token);
      expect((await afterSignOut.callTool("whoami")).json?.user).toMatchObject({ displayName: lan.displayName });

      await backendApi.createEmailCode(lan.email);
      const code = await backendApi.getEmailCode(lan.email);
      const session = await backendApi.callJson<{ token: string }>("POST", "/auth/email-sessions", {
        body: { email: lan.email, code },
      });
      expect(session.token).toBeTruthy();

      const revoked = await backendApi.call("DELETE", `/me/tokens/${created.id}`, { token: session.token });
      expect(revoked.status()).toBe(204);

      const afterRevoke = await connectMcp(request, created.token);
      const refused = await afterRevoke.callTool("whoami");
      expect(refused.isError).toBe(true);
      expect(refused.text).toContain("UNAUTHENTICATED");

      const stillSignedIn = await backendApi.callJson<{ user: { displayName: string } }>("GET", "/me", {
        token: session.token,
      });
      expect(stillSignedIn.user.displayName).toBe(lan.displayName);
    },
  );
});
