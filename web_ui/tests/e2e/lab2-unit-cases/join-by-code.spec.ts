// Runs the Lab 2 unit test cases of JoinByCode (_create_by_code) through POST /join-requests with a code.
import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { expectApiError, expectSuccess } from "./unit-case-api";
import type { BackendApi, TestUser } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.joinByCode;

interface JoinRequest {
  id: string;
  status: string;
  workspaceId: string;
}

function sendCode(backendApi: BackendApi, user: TestUser, code: string) {
  return backendApi.call("POST", "/join-requests", { token: user.token, body: { code } });
}

test.describe("JoinByCode", { tag: ["@lab2", "@JoinByCode"] }, () => {
  test("UTCID01 should create a pending request for a valid code", async ({ backendApi, team, createUser }) => {
    const applicant = await createUser(inputs.applicantName);

    const joinRequest = await expectSuccess<JoinRequest>(await sendCode(backendApi, applicant, team.workspace.joinCode));

    expect(joinRequest).toMatchObject({ status: "pending", workspaceId: team.workspace.id });
  });

  test("UTCID02 should normalise a messy code and update the pending request instead of adding one", async ({
    backendApi,
    team,
    createUser,
  }) => {
    const applicant = await createUser(inputs.applicantName);
    const first = await expectSuccess<JoinRequest>(await sendCode(backendApi, applicant, team.workspace.joinCode));
    const lower = team.workspace.joinCode.toLowerCase();
    const messyCode = ` ${lower.slice(0, 3)}-${lower.slice(3, 6)} ${lower.slice(6)} `;

    const second = await expectSuccess<JoinRequest>(await sendCode(backendApi, applicant, messyCode));
    const mine = await backendApi.callJson<JoinRequest[]>("GET", "/join-requests/mine", { token: applicant.token });

    expect(second.id).toBe(first.id);
    expect(mine.filter((request) => request.status === "pending")).toHaveLength(1);
  });

  test("UTCID03 should refuse a code of 6 characters", async ({ backendApi, team, createUser }) => {
    const applicant = await createUser(inputs.applicantName);

    const response = await sendCode(backendApi, applicant, team.workspace.joinCode.slice(0, 6));

    await expectApiError(response, 400, "INVALID_CODE", messages.joinByCode.invalidCode);
  });

  test("UTCID04 should refuse a code of 8 characters", async ({ backendApi, team, createUser }) => {
    const applicant = await createUser(inputs.applicantName);

    const response = await sendCode(backendApi, applicant, `${team.workspace.joinCode}A`);

    await expectApiError(response, 400, "INVALID_CODE", messages.joinByCode.invalidCode);
  });

  test("UTCID05 should refuse a code with a special character", async ({ backendApi, team, createUser }) => {
    const applicant = await createUser(inputs.applicantName);

    const response = await sendCode(backendApi, applicant, `${team.workspace.joinCode.slice(0, 6)}!`);

    await expectApiError(response, 400, "INVALID_CODE", messages.joinByCode.invalidCode);
  });

  test("UTCID06 should answer not found for a well-formed code no workspace uses", async ({ backendApi, team, createUser }) => {
    const applicant = await createUser(inputs.applicantName);
    const unusedCode = team.workspace.joinCode === "ZZZZZZZ" ? "YYYYYYY" : "ZZZZZZZ";

    const response = await sendCode(backendApi, applicant, unusedCode);

    await expectApiError(response, 404, "INVALID_CODE", messages.joinByCode.unknownCode);
  });

  test("UTCID07 should refuse a person who is already a member", async ({ backendApi, team }) => {
    const response = await sendCode(backendApi, team.member, team.workspace.joinCode);

    await expectApiError(response, 409, "ALREADY_MEMBER", messages.joinByCode.alreadyMember);
  });
});
