// Runs the Lab 2 unit test cases of OpenWorkspace (get_workspace) through GET /workspaces/{id}.
import { format } from "@/lib/i18n";

import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { expectApiError, expectSuccess } from "./unit-case-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.openWorkspace;

interface OpenedWorkspace {
  kind: string;
  name: string;
  myRole?: string;
}

test.describe("OpenWorkspace", { tag: ["@lab2", "@OpenWorkspace"] }, () => {
  test("UTCID01 should open the owner's personal workspace", async ({ backendApi, team }) => {
    const response = await backendApi.call("GET", `/workspaces/${team.owner.personalWorkspaceId}`, { token: team.owner.token });

    const workspace = await expectSuccess<OpenedWorkspace>(response);
    expect(workspace).toMatchObject({
      kind: "personal",
      name: format(messages.openWorkspace.personalName, { name: team.owner.displayName }),
    });
  });

  test("UTCID02 should hide someone else's personal workspace", async ({ backendApi, team }) => {
    const response = await backendApi.call("GET", `/workspaces/${team.owner.personalWorkspaceId}`, { token: team.member.token });

    await expectApiError(response, 404, "NOT_FOUND", messages.openWorkspace.notFound);
  });

  test("UTCID03 should open the shared workspace as owner", async ({ backendApi, team }) => {
    const response = await backendApi.call("GET", `/workspaces/${team.workspace.id}`, { token: team.owner.token });

    expect((await expectSuccess<OpenedWorkspace>(response)).myRole).toBe("owner");
  });

  test("UTCID04 should open the shared workspace as member", async ({ backendApi, team }) => {
    const response = await backendApi.call("GET", `/workspaces/${team.workspace.id}`, { token: team.member.token });

    expect((await expectSuccess<OpenedWorkspace>(response)).myRole).toBe("member");
  });

  test("UTCID05 should refuse a person outside the group", async ({ backendApi, team, createUser }) => {
    const outsider = await createUser(inputs.outsiderName);

    const response = await backendApi.call("GET", `/workspaces/${team.workspace.id}`, { token: outsider.token });

    await expectApiError(response, 403, "NOT_MEMBER", messages.openWorkspace.notMember);
  });

  test("UTCID06 should refuse a member who has just left", async ({ backendApi, team }) => {
    const leave = await backendApi.call("DELETE", `/workspaces/${team.workspace.id}/members/me`, { token: team.member.token });
    expect(leave.status()).toBe(204);

    const response = await backendApi.call("GET", `/workspaces/${team.workspace.id}`, { token: team.member.token });

    await expectApiError(response, 403, "NOT_MEMBER", messages.openWorkspace.notMember);
  });

  test("UTCID07 should answer not found for an unknown workspace id", async ({ backendApi, team }) => {
    const response = await backendApi.call("GET", "/workspaces/khong-ton-tai", { token: team.owner.token });

    await expectApiError(response, 404, "NOT_FOUND", messages.openWorkspace.sharedNotFound);
  });
});
