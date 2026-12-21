// Covers UC09: creating a shared workspace and the refusals for missing fields, duplicate names and the owner limit.
import { t } from "@/lib/i18n";
import { expect, test } from "@e2e/fixtures/test";

const OWNED_WORKSPACES_MAX = 10;

test.describe("UC09 create a shared workspace", () => {
  test(
    "should create the workspace and open its #chung channel",
    { tag: "@TC-UC09-01" },
    async ({ page, createUser, signIn, uniqueId }) => {
      const owner = await createUser("Founder");
      await signIn(page, owner);
      await page.goto("/");

      await page.getByRole("button", { name: t.workspace.create }).click();
      await page.locator("#workspace-name").fill(`Team ${uniqueId}`);
      await page.locator("#workspace-brief").fill("Choose a project topic");
      await page.getByText(t.workspace.visibilityDiscoverable).click();
      await page.getByRole("button", { name: t.workspace.createButton }).click();

      await expect(page).toHaveURL(/\/w\/[^/]+\/c\/chung/);
      await expect(page.getByRole("link", { name: new RegExp(`Team ${uniqueId}`) }).first()).toBeVisible();
    },
  );

  test(
    "should keep the create button disabled until name and brief are filled",
    { tag: "@TC-UC09-02" },
    async ({ page, createUser, signIn }) => {
      const owner = await createUser("Halfway");
      await signIn(page, owner);
      await page.goto("/");
      await page.getByRole("button", { name: t.workspace.create }).click();

      await page.locator("#workspace-name").fill("Only a name");

      const create = page.getByRole("button", { name: t.workspace.createButton });
      await expect(create).toBeDisabled();
      await page.locator("#workspace-brief").fill("Choose a project topic");
      await expect(create).toBeEnabled();
    },
  );

  test("should name the missing fields when the API gets an empty name and brief", async ({ backendApi, createUser }) => {
    const owner = await createUser("Blank");

    const response = await backendApi.call("POST", "/workspaces", { token: owner.token, body: { name: " ", brief: " " } });

    expect([response.status(), (await response.json()).error.code]).toEqual([400, "MISSING_FIELDS"]);
  });

  test("should refuse a second workspace with the same name for the same owner", async ({ backendApi, createUser, uniqueId }) => {
    const owner = await createUser("Twin");
    await backendApi.createWorkspace(owner, { name: `Twin ${uniqueId}` });

    const response = await backendApi.call("POST", "/workspaces", {
      token: owner.token,
      body: { name: `Twin ${uniqueId}`, brief: "Same name again" },
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([409, "NAME_TAKEN"]);
  });

  test("should allow the same name for a different owner", async ({ backendApi, createUser, uniqueId }) => {
    const first = await createUser("Alpha");
    const second = await createUser("Beta");
    await backendApi.createWorkspace(first, { name: `Shared name ${uniqueId}` });

    const response = await backendApi.call("POST", "/workspaces", {
      token: second.token,
      body: { name: `Shared name ${uniqueId}`, brief: "Different owner" },
    });

    expect(response.status()).toBe(201);
  });

  test("should stop an owner at the workspace limit", async ({ backendApi, createUser, uniqueId }) => {
    const owner = await createUser("Collector");
    for (let created = 0; created < OWNED_WORKSPACES_MAX; created += 1) {
      await backendApi.createWorkspace(owner, { name: `Owned ${created} ${uniqueId}` });
    }

    const response = await backendApi.call("POST", "/workspaces", {
      token: owner.token,
      body: { name: `One too many ${uniqueId}`, brief: "Over the limit" },
    });

    expect([response.status(), (await response.json()).error.code]).toEqual([409, "OWNED_LIMIT"]);
  });
});
