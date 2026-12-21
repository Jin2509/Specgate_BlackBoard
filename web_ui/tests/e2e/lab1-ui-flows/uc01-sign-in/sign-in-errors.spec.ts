// Covers UC01 exceptions: bad email, wrong or used-up codes, sending too often, guarded pages, sign-out and dead sessions.
import { readdir } from "node:fs/promises";

import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";
import { MAIL_OUTBOX_DIR, WEB_URL } from "@e2e/support/e2e-environment";

const WRONG_ATTEMPTS_MAX = 5;
const CODES_PER_HOUR_MAX = 5;

test.describe("UC01 sign-in errors", () => {
  test("should reject a malformed email and send no code", async ({ page, uniqueId }) => {
    const malformed = `not-an-email-${uniqueId}`;
    await page.goto("/login");

    await page.getByLabel(t.auth.emailLabel).fill(malformed);
    await page.getByRole("button", { name: t.auth.sendCode }).click();

    await expect(page.getByLabel(t.auth.emailLabel)).toHaveAttribute("aria-invalid", "true");
    const outbox = await readdir(MAIL_OUTBOX_DIR).catch(() => []);
    expect(outbox.some((name) => name.startsWith(malformed))).toBe(false);
  });

  test(
    "should flag a wrong code and keep the visitor on the code step",
    { tag: "@TC-UC01-07" },
    async ({ page, createUser, backendApi }) => {
      const user = await createUser("Wrongcode");
      await page.goto("/login");
      await page.getByLabel(t.auth.emailLabel).fill(user.email);
      await page.getByRole("button", { name: t.auth.sendCode }).click();

      const actual = await backendApi.getEmailCode(user.email);
      await page.getByLabel(t.auth.codeLabel).fill(actual === "000000" ? "111111" : "000000");
      await page.getByRole("button", { name: t.auth.verifyCode }).click();

      await expect(page.getByLabel(t.auth.codeLabel)).toHaveAttribute("aria-invalid", "true");
      await expect(page).toHaveURL(/\/login/);
    },
  );

  test("should void the code after too many wrong guesses", { tag: "@TC-UC01-07" }, async ({ backendApi, createUser }) => {
    const user = await createUser("Guesser");
    await backendApi.createEmailCode(user.email);
    const code = await backendApi.getEmailCode(user.email);
    const wrongCode = code === "000000" ? "111111" : "000000";

    for (let attempt = 0; attempt < WRONG_ATTEMPTS_MAX; attempt += 1) {
      await backendApi.call("POST", "/auth/email-sessions", { body: { email: user.email, code: wrongCode } });
    }
    const response = await backendApi.call("POST", "/auth/email-sessions", { body: { email: user.email, code } });

    expect(response.status()).toBe(400);
    expect((await response.json()).error.code).toBe("EMAIL_CODE_INVALID");
  });

  test("should refuse a code that was already used", async ({ backendApi, createUser }) => {
    const user = await createUser("Reuser");
    await backendApi.createEmailCode(user.email);
    const code = await backendApi.getEmailCode(user.email);
    const first = await backendApi.call("POST", "/auth/email-sessions", { body: { email: user.email, code } });

    const second = await backendApi.call("POST", "/auth/email-sessions", { body: { email: user.email, code } });

    expect(first.status()).toBe(201);
    expect(second.status()).toBe(400);
  });

  test("should stop sending codes after the hourly limit", async ({ backendApi, uniqueId }) => {
    const email = `limit-${uniqueId}@example.test`;
    for (let sent = 0; sent < CODES_PER_HOUR_MAX; sent += 1) {
      expect((await backendApi.createEmailCode(email)).status()).toBe(201);
    }

    const response = await backendApi.createEmailCode(email);

    expect(response.status()).toBe(429);
    expect((await response.json()).error.code).toBe("EMAIL_CODE_LIMIT");
  });

  test(
    "should return to the original idea board after verifying an email code",
    { tag: "@TC-UC01-02" },
    async ({ page, team, backendApi }) => {
      const board = `/w/${team.workspace.id}/board`;

      await page.goto(board);

      await expect(page).toHaveURL(/\/login\?next=/);
      expect(new URL(page.url()).searchParams.get("next")).toBe(board);
      await page.getByLabel(t.auth.emailLabel).fill(team.member.email);
      await page.getByRole("button", { name: t.auth.sendCode }).click();
      await page.getByLabel(t.auth.codeLabel).fill(await backendApi.getEmailCode(team.member.email));
      await page.getByRole("button", { name: t.auth.verifyCode }).click();

      await expect(page).toHaveURL(new RegExp(`${board}$`));
      await expect(page.getByRole("heading", { name: t.board.pageTitle })).toBeVisible();
    },
  );

  test("should treat a forged session cookie as signed out", async ({ page, createUser }) => {
    const user = await createUser("Forged");
    await page.context().addCookies([{ name: "sg_session", value: `${user.token}tampered`, url: WEB_URL }]);

    await page.goto("/");

    await expect(page).toHaveURL(/\/login/);
  });

  test(
    "should sign out from the account menu and guard pages again",
    { tag: "@TC-UC01-04" },
    async ({ page, createUser, signIn }) => {
      const user = await createUser("Leaver");
      await signIn(page, user);
      await page.goto("/");

      await page.getByRole("button", { name: user.displayName }).click();
      await page.getByRole("menuitem", { name: t.auth.signOut }).click();

      await expect(page).toHaveURL(/\/login/);
      await page.goto("/");
      await expect(page).toHaveURL(/\/login/);
    },
  );
});
