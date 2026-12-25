// Runs the Lab 2 unit test cases of BuildAgentHistory (_history) through what the fake agent says it was sent.
import { format } from "@/lib/i18n";

import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { askAgentForAnswer } from "./unit-case-api";
import type { BackendApi, TestUser } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.buildAgentHistory;

// The fake agent opens every answer with how many earlier questions reached it, which shows what _history kept.
const FAKE_ERROR_MARKER = "[fake-error]";
const NOT_REACHABLE_THROUGH_API = inputs.onlyByUnitTest;

async function askQuestions(backendApi: BackendApi, user: TestUser, conversationId: string, count: number): Promise<string> {
  let lastAnswer = "";
  for (let index = 1; index <= count; index += 1) {
    lastAnswer = (await askAgentForAnswer(backendApi, user, conversationId, format(inputs.numberedQuestion, { index: index })))
      .turn.text;
  }
  return lastAnswer;
}

function keptQuestions(count: number): string {
  return format(messages.buildAgentHistory.keptQuestions, { count });
}

test.describe("BuildAgentHistory", { tag: ["@lab2", "@BuildAgentHistory"] }, () => {
  test("UTCID01 should send question, answer and the new question in order", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    const answer = await askQuestions(backendApi, team.owner, conversation.id, 2);

    expect(answer.startsWith(keptQuestions(1))).toBe(true);
  });

  test("UTCID02 should leave out a failed answer and the question it failed on", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);
    const failed = await askAgentForAnswer(
      backendApi,
      team.owner,
      conversation.id,
      format(inputs.failingQuestion, { marker: FAKE_ERROR_MARKER }),
    );
    expect(failed.turn.error).toBeTruthy();

    const answer = await askAgentForAnswer(backendApi, team.owner, conversation.id, inputs.retryQuestion);

    expect(answer.turn.text.startsWith(messages.buildAgentHistory.firstQuestion)).toBe(true);
  });

  test("UTCID03 should leave out a question that got no answer", () => {
    test.skip(true, NOT_REACHABLE_THROUGH_API);
  });

  test("UTCID04 should drop an answer at the start of the window", () => {
    test.skip(true, NOT_REACHABLE_THROUGH_API);
  });

  test("UTCID05 should merge two answers in a row", () => {
    test.skip(true, NOT_REACHABLE_THROUGH_API);
  });

  test("UTCID06 should keep every turn while the conversation stays under 40 turns", async ({ backendApi, team }) => {
    test.info().annotations.push({
      type: "approximation",
      description: inputs.turnCountChange,
    });
    const conversation = await backendApi.createConversation(team.owner);

    const answer = await askQuestions(backendApi, team.owner, conversation.id, 20);

    expect(answer.startsWith(keptQuestions(19))).toBe(true);
  });

  test("UTCID07 should cut 41 turns to the newest 40 and drop the answer left at the start", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    const answer = await askQuestions(backendApi, team.owner, conversation.id, 21);

    // Without the cut the 21st question would carry all 20 earlier ones.
    expect(answer.startsWith(keptQuestions(19))).toBe(true);
  });

  test("UTCID08 should return nothing for an empty list", () => {
    test.skip(true, NOT_REACHABLE_THROUGH_API);
  });
});
