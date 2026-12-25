// Runs the Lab 2 unit test cases of CreateAgentHighlight (add_highlight) through POST .../channels/chung/highlights.
import { format } from "@/lib/i18n";

import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { createOwnMessage, expectApiError, expectSuccess } from "./unit-case-api";
import type { BackendApi, ChannelMessage, TestUser, TestWorkspace } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.createAgentHighlight;

const AGENT_HIGHLIGHTS_MAX = 30;
const LONG_MESSAGE = inputs.longMessage;

interface Segment {
  messageId: string;
  text: string;
}

interface SavedHighlight {
  text: string;
  author: { kind: string; userId: string };
  skippedMessageIds: string[];
}

interface ChannelSetup {
  longMessage: ChannelMessage;
  lanMessage: ChannelMessage;
  systemMessage: ChannelMessage;
}

async function prepareChannel(backendApi: BackendApi, owner: TestUser, member: TestUser, workspace: TestWorkspace) {
  const longMessage = await createOwnMessage(backendApi, member, workspace, LONG_MESSAGE);
  const lanMessage = await createOwnMessage(backendApi, owner, workspace, inputs.ownMessage);
  const helpReply = await backendApi.createMessage(member, workspace, "/help");
  return { longMessage, lanMessage, systemMessage: helpReply[1] } satisfies ChannelSetup;
}

function createHighlight(backendApi: BackendApi, user: TestUser, workspace: TestWorkspace, segments: Segment[]) {
  return backendApi.call("POST", `/workspaces/${workspace.id}/channels/chung/highlights`, {
    token: user.token,
    body: { segments, label: "important" },
  });
}

async function fillHighlights(backendApi: BackendApi, user: TestUser, workspace: TestWorkspace, segment: Segment, count: number) {
  for (let index = 0; index < count; index += 1) {
    await expectSuccess(await createHighlight(backendApi, user, workspace, [segment]));
  }
}

test.describe("CreateAgentHighlight", { tag: ["@lab2", "@CreateAgentHighlight"] }, () => {
  test("UTCID01 should save a whole message of Long with its words unchanged", async ({ backendApi, team }) => {
    const { longMessage } = await prepareChannel(backendApi, team.owner, team.member, team.workspace);

    const highlight = await expectSuccess<SavedHighlight>(
      await createHighlight(backendApi, team.owner, team.workspace, [{ messageId: longMessage.id, text: LONG_MESSAGE }]),
    );

    expect(highlight).toMatchObject({ text: LONG_MESSAGE, author: { kind: "human", userId: team.member.id } });
  });

  test("UTCID02 should skip Lan's own message and keep Long's passage", async ({ backendApi, team }) => {
    const { longMessage, lanMessage } = await prepareChannel(backendApi, team.owner, team.member, team.workspace);

    const highlight = await expectSuccess<SavedHighlight>(
      await createHighlight(backendApi, team.owner, team.workspace, [
        { messageId: lanMessage.id, text: inputs.ownMessage },
        { messageId: longMessage.id, text: inputs.secondSentence },
      ]),
    );

    expect(highlight.text).toBe(inputs.secondSentence);
    expect(highlight.skippedMessageIds).toEqual([lanMessage.id]);
  });

  test("UTCID03 should refuse changed words", async ({ backendApi, team }) => {
    const { longMessage } = await prepareChannel(backendApi, team.owner, team.member, team.workspace);

    const response = await createHighlight(backendApi, team.owner, team.workspace, [
      { messageId: longMessage.id, text: inputs.foreignSentence },
    ]);

    await expectApiError(
      response,
      400,
      "TEXT_CHANGED",
      format(messages.createAgentHighlight.textChanged, { name: team.member.displayName }),
    );
  });

  test("UTCID04 should refuse a highlight made only of Lan's own message", async ({ backendApi, team }) => {
    const { lanMessage } = await prepareChannel(backendApi, team.owner, team.member, team.workspace);

    const response = await createHighlight(backendApi, team.owner, team.workspace, [
      { messageId: lanMessage.id, text: inputs.ownMessage },
    ]);

    await expectApiError(response, 400, "OWN_MESSAGE", messages.createAgentHighlight.ownMessage);
  });

  test("UTCID05 should refuse a system message", async ({ backendApi, team }) => {
    const { systemMessage } = await prepareChannel(backendApi, team.owner, team.member, team.workspace);

    const response = await createHighlight(backendApi, team.owner, team.workspace, [
      { messageId: systemMessage.id, text: inputs.commandListStart },
    ]);

    await expectApiError(response, 400, "SYSTEM_MESSAGE", messages.createAgentHighlight.systemMessage);
  });

  test("UTCID06 should answer not found for a message of another channel", async ({ backendApi, team }) => {
    await prepareChannel(backendApi, team.owner, team.member, team.workspace);
    const otherChannel = await backendApi.createChannel(team.owner, team.workspace, "ky-thuat");
    const otherMessage = await createOwnMessage(backendApi, team.member, team.workspace, "Tin K1", otherChannel.name);

    const response = await createHighlight(backendApi, team.owner, team.workspace, [
      { messageId: otherMessage.id, text: "Tin K1" },
    ]);

    await expectApiError(response, 404, "NOT_FOUND", messages.createAgentHighlight.messageNotFound);
  });

  test("UTCID07 should save the 30th highlight", async ({ backendApi, team }) => {
    const { longMessage } = await prepareChannel(backendApi, team.owner, team.member, team.workspace);
    const segment = { messageId: longMessage.id, text: inputs.firstSentence };
    await fillHighlights(backendApi, team.owner, team.workspace, segment, AGENT_HIGHLIGHTS_MAX - 1);

    const response = await createHighlight(backendApi, team.owner, team.workspace, [segment]);

    expect(response.status()).toBe(201);
  });

  test("UTCID08 should refuse a 31st highlight", async ({ backendApi, team }) => {
    const { longMessage } = await prepareChannel(backendApi, team.owner, team.member, team.workspace);
    const segment = { messageId: longMessage.id, text: inputs.firstSentence };
    await fillHighlights(backendApi, team.owner, team.workspace, segment, AGENT_HIGHLIGHTS_MAX);

    const response = await createHighlight(backendApi, team.owner, team.workspace, [segment]);

    await expectApiError(response, 409, "HIGHLIGHT_LIMIT", messages.createAgentHighlight.limit);
  });
});
