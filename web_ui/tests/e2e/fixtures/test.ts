// Extends the Playwright test with backend access, unique test users, signed-in pages, a shared workspace and a channel.
import { test as base, type Page } from "@playwright/test";

import { BackendApi, type TestChannel, type TestUser, type TestWorkspace } from "./backend-api";
import { WEB_URL } from "../support/e2e-environment";

const SESSION_COOKIE = "sg_session";

interface TeamFixture {
  owner: TestUser;
  member: TestUser;
  workspace: TestWorkspace;
}

interface E2eFixtures {
  backendApi: BackendApi;
  /** Short value unique to this test run, so scenarios never collide on names or email addresses. */
  uniqueId: string;
  createUser: (label: string) => Promise<TestUser>;
  signIn: (page: Page, user: TestUser) => Promise<void>;
  /** An owner with a key, a member with a key, and a hidden shared workspace they both belong to. */
  team: TeamFixture;
  /** A channel the team owner adds next to #chung, for scenarios that must not share the default channel. */
  teamChannel: TestChannel;
}

export const test = base.extend<E2eFixtures>({
  backendApi: async ({ request }, provide) => {
    await provide(new BackendApi(request));
  },
  uniqueId: async ({}, provide, testInfo) => {
    await provide(`${Date.now().toString(36)}${testInfo.workerIndex}${testInfo.repeatEachIndex}`);
  },
  createUser: async ({ backendApi, uniqueId }, provide) => {
    await provide((label) =>
      backendApi.createUser(`${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${uniqueId}@example.test`, label),
    );
  },
  signIn: async ({}, provide) => {
    await provide(async (page, user) => {
      await page
        .context()
        .addCookies([{ name: SESSION_COOKIE, value: user.token, url: WEB_URL, httpOnly: true, sameSite: "Lax" }]);
    });
  },
  team: async ({ backendApi, createUser, uniqueId }, provide) => {
    const owner = await createUser("Lan");
    const member = await createUser("Long");
    await backendApi.saveKey(owner);
    await backendApi.saveKey(member);
    const workspace = await backendApi.createWorkspace(owner, { name: `Verification ${uniqueId}` });
    await backendApi.addMember(owner, workspace, member);
    await provide({ owner, member, workspace });
  },
  teamChannel: async ({ backendApi, team, uniqueId }, provide) => {
    await provide(await backendApi.createChannel(team.owner, team.workspace, `e2e-${uniqueId}`));
  },
});

export { expect } from "@playwright/test";
