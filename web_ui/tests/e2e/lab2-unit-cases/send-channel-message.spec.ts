// Runs the Lab 2 unit test cases of SendChannelMessage (post_message) through POST .../channels/{channel}/messages.
import { format } from "@/lib/i18n";

import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { createOwnMessage, expectApiError, expectSuccess, postMessage } from "./unit-case-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.sendChannelMessage;

const MESSAGE_LENGTH_MAX = 20_000;

interface PostedMessage {
  id: string;
  text: string;
  senderKind: string;
  senderId: string;
  body: Array<{ t: string; v: string }>;
}

test.describe("SendChannelMessage", { tag: ["@lab2", "@SendChannelMessage"] }, () => {
  test("UTCID01 should save one message with the surrounding spaces removed", async ({ backendApi, team }) => {
    const response = await postMessage(backendApi, team.member, team.workspace, { text: inputs.spacedProposal });

    const { messages: posted } = await expectSuccess<{ messages: PostedMessage[] }>(response);
    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({ text: inputs.proposal, senderKind: "human", senderId: team.member.id });
  });

  test("UTCID02 should mark @Lan as a mention", async ({ backendApi, team }) => {
    const response = await postMessage(backendApi, team.member, team.workspace, {
      text: format(inputs.mentionRequest, { name: team.owner.displayName }),
    });

    const { messages: posted } = await expectSuccess<{ messages: PostedMessage[] }>(response);
    expect(posted[0].body).toContainEqual({ t: "mention", v: team.owner.displayName });
  });

  test("UTCID03 should save the message and add a system reply listing the commands", async ({ backendApi, team }) => {
    const response = await postMessage(backendApi, team.member, team.workspace, { text: "/help" });

    const { messages: posted } = await expectSuccess<{ messages: PostedMessage[] }>(response);
    expect(posted.map((message) => message.senderKind)).toEqual(["human", "system"]);
    expect(posted[1].text.startsWith(messages.sendChannelMessage.helpPrefix)).toBe(true);
  });

  test("UTCID04 should refuse a message made of spaces only", async ({ backendApi, team }) => {
    const response = await postMessage(backendApi, team.member, team.workspace, { text: "   " });

    await expectApiError(response, 400, "EMPTY", messages.sendChannelMessage.empty);
  });

  test("UTCID05 should save a message of exactly 20 000 characters", async ({ backendApi, team }) => {
    const text = "a".repeat(MESSAGE_LENGTH_MAX);

    const { messages: posted } = await expectSuccess<{ messages: PostedMessage[] }>(
      await postMessage(backendApi, team.member, team.workspace, { text }),
    );

    expect(posted[0].text).toHaveLength(MESSAGE_LENGTH_MAX);
  });

  test("UTCID06 should refuse a message of 20 001 characters", async ({ backendApi, team }) => {
    const response = await postMessage(backendApi, team.member, team.workspace, { text: "a".repeat(MESSAGE_LENGTH_MAX + 1) });

    await expectApiError(response, 400, "VALIDATION_ERROR");
  });

  test("UTCID07 should refuse a person outside the group", async ({ backendApi, team, createUser }) => {
    const outsider = await createUser(inputs.outsiderName);

    const response = await postMessage(backendApi, outsider, team.workspace, { text: inputs.greeting });

    await expectApiError(response, 403, "NOT_MEMBER", messages.sendChannelMessage.notMember);
  });

  test("UTCID08 should refuse a reply to a message of another workspace", async ({ backendApi, team }) => {
    const otherWorkspace = await backendApi.createWorkspace(team.owner, { name: inputs.otherWorkspaceName });
    const otherMessage = await createOwnMessage(backendApi, team.owner, otherWorkspace, "Tin T9");

    const response = await postMessage(backendApi, team.member, team.workspace, {
      text: inputs.greeting,
      replyToId: otherMessage.id,
    });

    await expectApiError(response, 404, "NOT_FOUND", messages.sendChannelMessage.replyNotFound);
  });

  test("UTCID09 should answer not found for a channel that does not exist", async ({ backendApi, team }) => {
    const response = await postMessage(backendApi, team.member, team.workspace, { text: inputs.greeting }, "khong-co");

    await expectApiError(response, 404, "NOT_FOUND", messages.sendChannelMessage.channelNotFound);
  });
});
