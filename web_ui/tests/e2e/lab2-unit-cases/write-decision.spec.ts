// Runs the Lab 2 unit test cases of WriteDecision (write_decision) through POST /workspaces/{id}/board/decisions.
import { format } from "@/lib/i18n";

import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { createOwnMessage, expectApiError, expectSuccess, type BoardItem } from "./unit-case-api";
import type { BackendApi, TestUser, TestWorkspace } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.writeDecision;

const SOURCES_MAX = 20;
const BODY = inputs.body;
const REASON = inputs.reason;

function writeDecision(
  backendApi: BackendApi,
  user: TestUser,
  workspace: TestWorkspace,
  body: { body: string; reason?: string; sourceMessageIds?: string[] },
) {
  return backendApi.call("POST", `/workspaces/${workspace.id}/board/decisions`, { token: user.token, body });
}

async function createMessages(
  backendApi: BackendApi,
  user: TestUser,
  workspace: TestWorkspace,
  count: number,
): Promise<string[]> {
  const ids: string[] = [];
  for (let index = 1; index <= count; index += 1) {
    ids.push((await createOwnMessage(backendApi, user, workspace, format(inputs.numberedMessage, { index: index }))).id);
  }
  return ids;
}

test.describe("WriteDecision", { tag: ["@lab2", "@WriteDecision"] }, () => {
  test("UTCID01 should add a decided idea written by the owner", async ({ backendApi, team }) => {
    const item = await expectSuccess<BoardItem>(
      await writeDecision(backendApi, team.owner, team.workspace, { body: BODY, reason: REASON }),
    );

    expect(item).toMatchObject({
      kind: "idea",
      status: "decided",
      body: BODY,
      reason: REASON,
      createdBy: { id: team.owner.id },
      decidedBy: { id: team.owner.id },
    });
  });

  test("UTCID02 should credit each speaker once and link the first source message", async ({ backendApi, team }) => {
    const longMessage = await createOwnMessage(backendApi, team.member, team.workspace, inputs.firstMessage);
    const lanMessage = await createOwnMessage(backendApi, team.owner, team.workspace, inputs.secondMessage);

    const item = await expectSuccess<BoardItem>(
      await writeDecision(backendApi, team.owner, team.workspace, {
        body: BODY,
        reason: REASON,
        sourceMessageIds: [longMessage.id, longMessage.id, lanMessage.id],
      }),
    );

    expect(item.authorName).toBe(
      format(messages.writeDecision.rewrittenFrom, {
        owner: team.owner.displayName,
        source: format(inputs.twoSenders, { first: team.member.displayName, second: team.owner.displayName }),
      }),
    );
    expect(item.source.messageId).toBe(longMessage.id);
  });

  test("UTCID03 should leave the reason empty when it is only spaces", async ({ backendApi, team }) => {
    const item = await expectSuccess<BoardItem>(
      await writeDecision(backendApi, team.owner, team.workspace, { body: BODY, reason: "   " }),
    );

    expect(item).toMatchObject({ status: "decided", reason: null });
  });

  test("UTCID04 should refuse a member", async ({ backendApi, team }) => {
    const response = await writeDecision(backendApi, team.member, team.workspace, { body: BODY, reason: REASON });

    await expectApiError(response, 403, "FORBIDDEN", messages.writeDecision.ownerOnly);
  });

  test("UTCID05 should refuse a body made of spaces only", async ({ backendApi, team }) => {
    const response = await writeDecision(backendApi, team.owner, team.workspace, { body: "   ", reason: REASON });

    await expectApiError(response, 400, "EMPTY", messages.writeDecision.empty);
  });

  test("UTCID06 should accept 20 source messages", async ({ backendApi, team }) => {
    const sourceMessageIds = await createMessages(backendApi, team.member, team.workspace, SOURCES_MAX);

    const response = await writeDecision(backendApi, team.owner, team.workspace, {
      body: BODY,
      reason: REASON,
      sourceMessageIds,
    });

    expect(response.status()).toBe(201);
  });

  test("UTCID07 should refuse 21 source messages", async ({ backendApi, team }) => {
    const sourceMessageIds = await createMessages(backendApi, team.member, team.workspace, SOURCES_MAX + 1);

    const response = await writeDecision(backendApi, team.owner, team.workspace, {
      body: BODY,
      reason: REASON,
      sourceMessageIds,
    });

    await expectApiError(response, 400, "VALIDATION_ERROR", messages.writeDecision.tooManySources);
  });

  test("UTCID08 should refuse a message of another workspace", async ({ backendApi, team }) => {
    const otherWorkspace = await backendApi.createWorkspace(team.owner, { name: inputs.otherWorkspaceName });
    const otherMessage = await createOwnMessage(backendApi, team.owner, otherWorkspace, "Tin T9");

    const response = await writeDecision(backendApi, team.owner, team.workspace, {
      body: BODY,
      reason: REASON,
      sourceMessageIds: [otherMessage.id],
    });

    await expectApiError(response, 404, "NOT_FOUND", messages.writeDecision.sourceNotFound);
  });

  test("UTCID09 should refuse a system message", async ({ backendApi, team }) => {
    const helpReply = await backendApi.createMessage(team.member, team.workspace, "/help");

    const response = await writeDecision(backendApi, team.owner, team.workspace, {
      body: BODY,
      reason: REASON,
      sourceMessageIds: [helpReply[1].id],
    });

    await expectApiError(response, 404, "NOT_FOUND", messages.writeDecision.sourceNotFound);
  });
});
