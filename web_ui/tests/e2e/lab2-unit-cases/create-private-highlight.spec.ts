// Runs the Lab 2 unit test cases of CreatePrivateHighlight (create_private) through POST /private-highlights.
import { format } from "@/lib/i18n";

import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { askAgentForAnswer, expectApiError, expectSuccess, type Turn } from "./unit-case-api";
import type { BackendApi, TestUser } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.createPrivateHighlight;

const PRIVATE_HIGHLIGHTS_MAX = 200;
const QUESTION = inputs.question;
const ANSWER_SENTENCE = inputs.answerSentence;
const FAKE_ERROR_MARKER = "[fake-error]";

interface SavedPrivateHighlight {
  speakerKind: string;
  model: string | null;
  color: string;
  text: string;
}

interface Conversation {
  id: string;
  question: Turn;
  answer: Turn;
}

async function prepareConversation(backendApi: BackendApi, owner: TestUser): Promise<Conversation> {
  const { id } = await backendApi.createConversation(owner);
  const { user, turn } = await askAgentForAnswer(backendApi, owner, id, QUESTION);
  return { id, question: user, answer: turn };
}

function createPrivateHighlight(
  backendApi: BackendApi,
  user: TestUser,
  body: { conversationId: string; turnId: string; text: string; color?: string },
) {
  return backendApi.call("POST", "/private-highlights", { token: user.token, body: { color: "yellow", ...body } });
}

async function fillHighlights(backendApi: BackendApi, owner: TestUser, conversation: Conversation, count: number) {
  for (let index = 0; index < count; index += 1) {
    await expectSuccess(
      await createPrivateHighlight(backendApi, owner, {
        conversationId: conversation.id,
        turnId: conversation.answer.id,
        text: ANSWER_SENTENCE,
      }),
    );
  }
}

test.describe("CreatePrivateHighlight", { tag: ["@lab2", "@CreatePrivateHighlight"] }, () => {
  test("UTCID01 should save a passage of the agent's answer with the model of that moment", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);

    const highlight = await expectSuccess<SavedPrivateHighlight>(
      await createPrivateHighlight(backendApi, team.owner, {
        conversationId: conversation.id,
        turnId: conversation.answer.id,
        text: ANSWER_SENTENCE,
      }),
    );

    expect(highlight).toMatchObject({ speakerKind: "agent", color: "yellow", model: conversation.answer.model });
    expect(highlight.model).toBeTruthy();
  });

  test("UTCID02 should save Lan's own question as her words in green", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);

    const highlight = await expectSuccess<SavedPrivateHighlight>(
      await createPrivateHighlight(backendApi, team.owner, {
        conversationId: conversation.id,
        turnId: conversation.question.id,
        text: QUESTION,
        color: "green",
      }),
    );

    expect(highlight).toMatchObject({ speakerKind: "human", color: "green", text: QUESTION });
  });

  test("UTCID03 should hide Lan's conversation from Long", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);

    const response = await createPrivateHighlight(backendApi, team.member, {
      conversationId: conversation.id,
      turnId: conversation.answer.id,
      text: ANSWER_SENTENCE,
    });

    await expectApiError(response, 404, "NOT_FOUND", messages.createPrivateHighlight.conversationNotFound);
  });

  test("UTCID04 should refuse a failed turn", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);
    const failed = await askAgentForAnswer(
      backendApi,
      team.owner,
      conversation.id,
      format(inputs.failingFollowUp, { marker: FAKE_ERROR_MARKER }),
    );
    expect(failed.turn.error).toBeTruthy();

    const response = await createPrivateHighlight(backendApi, team.owner, {
      conversationId: conversation.id,
      turnId: failed.turn.id,
      text: failed.turn.text.slice(0, 10),
    });

    await expectApiError(response, 404, "NOT_FOUND", messages.createPrivateHighlight.turnNotFound);
  });

  test("UTCID05 should refuse a passage made of spaces only", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);

    const response = await createPrivateHighlight(backendApi, team.owner, {
      conversationId: conversation.id,
      turnId: conversation.answer.id,
      text: "   ",
    });

    await expectApiError(response, 400, "EMPTY", messages.createPrivateHighlight.empty);
  });

  test("UTCID06 should refuse words the agent never wrote", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);

    const response = await createPrivateHighlight(backendApi, team.owner, {
      conversationId: conversation.id,
      turnId: conversation.answer.id,
      text: inputs.neverWritten,
    });

    await expectApiError(response, 400, "NOT_IN_TURN", messages.createPrivateHighlight.notInTurn);
  });

  test("UTCID07 should refuse a colour outside the list", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);

    const response = await createPrivateHighlight(backendApi, team.owner, {
      conversationId: conversation.id,
      turnId: conversation.answer.id,
      text: ANSWER_SENTENCE,
      color: "red",
    });

    await expectApiError(response, 400, "VALIDATION_ERROR");
  });

  test("UTCID08 should save the 200th private highlight", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);
    await fillHighlights(backendApi, team.owner, conversation, PRIVATE_HIGHLIGHTS_MAX - 1);

    const response = await createPrivateHighlight(backendApi, team.owner, {
      conversationId: conversation.id,
      turnId: conversation.answer.id,
      text: ANSWER_SENTENCE,
    });

    expect(response.status()).toBe(201);
  });

  test("UTCID09 should refuse a 201st private highlight", async ({ backendApi, team }) => {
    const conversation = await prepareConversation(backendApi, team.owner);
    await fillHighlights(backendApi, team.owner, conversation, PRIVATE_HIGHLIGHTS_MAX);

    const response = await createPrivateHighlight(backendApi, team.owner, {
      conversationId: conversation.id,
      turnId: conversation.answer.id,
      text: ANSWER_SENTENCE,
    });

    await expectApiError(response, 409, "HIGHLIGHT_LIMIT", messages.createPrivateHighlight.limit);
  });
});
