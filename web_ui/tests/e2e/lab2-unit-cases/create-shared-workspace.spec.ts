// Runs the Lab 2 unit test cases of CreateSharedWorkspace (create_workspace) through POST /workspaces.
import { format } from "@/lib/i18n";

import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { expectApiError, expectSuccess } from "./unit-case-api";
import type { BackendApi, TestUser } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.createSharedWorkspace;

const BRIEF = inputs.brief;
const OWNED_WORKSPACES_MAX = 10;
const NAME_LENGTH_MAX = 80;

interface CreatedWorkspace {
  kind: string;
  name: string;
  visibility: string;
  myRole: string;
  joinCode: string;
  channels: Array<{ name: string }>;
}

function createWorkspace(backendApi: BackendApi, owner: TestUser, body: Record<string, unknown>) {
  return backendApi.call("POST", "/workspaces", { token: owner.token, body });
}

async function createOwnedWorkspaces(backendApi: BackendApi, owner: TestUser, count: number): Promise<void> {
  for (let index = 1; index <= count; index += 1) {
    await backendApi.createWorkspace(owner, { name: `Workspace ${index}`, brief: BRIEF });
  }
}

test.describe("CreateSharedWorkspace", { tag: ["@lab2", "@CreateSharedWorkspace"] }, () => {
  test("UTCID01 should create a hidden shared workspace owned by its creator with #chung and a join code", async ({
    backendApi,
    createUser,
  }) => {
    const owner = await createUser("Lan");

    const workspace = await expectSuccess<CreatedWorkspace>(
      await createWorkspace(backendApi, owner, { name: inputs.name, brief: BRIEF }),
    );

    expect(workspace).toMatchObject({ kind: "shared", name: inputs.name, visibility: "hidden", myRole: "owner" });
    expect(workspace.channels.map((channel) => channel.name)).toContain("chung");
    expect(workspace.joinCode).toMatch(/^[A-Z0-9]{7}$/);
  });

  test("UTCID02 should squeeze extra spaces in the name", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");

    const workspace = await expectSuccess<CreatedWorkspace>(
      await createWorkspace(backendApi, owner, { name: inputs.spacedName, brief: BRIEF }),
    );

    expect(workspace.name).toBe(inputs.collapsedName);
  });

  test("UTCID03 should refuse a name made of spaces only", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");

    const response = await createWorkspace(backendApi, owner, { name: "   ", brief: BRIEF });

    await expectApiError(response, 400, "MISSING_FIELDS", messages.createSharedWorkspace.missingName);
  });

  test("UTCID04 should refuse a brief made of spaces only", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");

    const response = await createWorkspace(backendApi, owner, { name: inputs.name, brief: "  " });

    await expectApiError(response, 400, "MISSING_FIELDS", messages.createSharedWorkspace.missingBrief);
  });

  test("UTCID05 should name both fields when name and brief are empty", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");

    const response = await createWorkspace(backendApi, owner, { name: "", brief: "" });

    await expectApiError(response, 400, "MISSING_FIELDS", messages.createSharedWorkspace.missingBoth);
  });

  test("UTCID06 should keep a name of exactly 80 characters", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");
    const name = "A".repeat(NAME_LENGTH_MAX);

    const workspace = await expectSuccess<CreatedWorkspace>(await createWorkspace(backendApi, owner, { name, brief: BRIEF }));

    expect(workspace.name).toBe(name);
  });

  test("UTCID07 should refuse a name of 81 characters", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");

    const response = await createWorkspace(backendApi, owner, { name: "A".repeat(NAME_LENGTH_MAX + 1), brief: BRIEF });

    await expectApiError(response, 400, "VALIDATION_ERROR");
  });

  test("UTCID08 should refuse a visibility outside hidden and discoverable", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");

    const response = await createWorkspace(backendApi, owner, { name: inputs.name, brief: BRIEF, visibility: "public" });

    await expectApiError(response, 400, "VALIDATION_ERROR");
  });

  test("UTCID09 should refuse a name the owner already uses, ignoring letter case", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");
    await backendApi.createWorkspace(owner, { name: inputs.name, brief: BRIEF });

    const response = await createWorkspace(backendApi, owner, { name: inputs.lowerCaseName, brief: BRIEF });

    await expectApiError(
      response,
      409,
      "NAME_TAKEN",
      format(messages.createSharedWorkspace.nameTaken, { name: inputs.lowerCaseName }),
    );
  });

  test("UTCID10 should create the tenth owned workspace", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");
    await createOwnedWorkspaces(backendApi, owner, OWNED_WORKSPACES_MAX - 1);

    const response = await createWorkspace(backendApi, owner, { name: inputs.name, brief: BRIEF });

    expect(response.status()).toBe(201);
  });

  test("UTCID11 should refuse an eleventh owned workspace", async ({ backendApi, createUser }) => {
    const owner = await createUser("Lan");
    await createOwnedWorkspaces(backendApi, owner, OWNED_WORKSPACES_MAX);

    const response = await createWorkspace(backendApi, owner, { name: inputs.name, brief: BRIEF });

    await expectApiError(response, 409, "OWNED_LIMIT", messages.createSharedWorkspace.ownedLimit);
  });
});
