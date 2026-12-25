// Runs the Lab 2 unit test cases of AskAgent (ask) through POST /conversations/{id}/turns with the fake agent.
import caseInputs from "./case-inputs.json";
import messages from "./expected-messages.json";
import { askAgent, askAgentForAnswer, expectApiError, getConversation } from "./unit-case-api";
import { expect, test } from "../fixtures/test";

const inputs = caseInputs.askAgent;

const QUESTION_LENGTH_MAX = 20_000;
const TITLE_LENGTH_MAX = 48;

test.describe("AskAgent", { tag: ["@lab2", "@AskAgent"] }, () => {
  test("UTCID01 should save the question and the answer and use the question as title", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    await askAgentForAnswer(backendApi, team.owner, conversation.id, inputs.databaseQuestion);
    const saved = await getConversation(backendApi, team.owner, conversation.id);

    expect(saved.turns.map((turn) => turn.role)).toEqual(["user", "assistant"]);
    expect(saved.title).toBe(inputs.databaseQuestion);
  });

  test("UTCID02 should answer a follow-up question and keep the first title", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);
    await askAgentForAnswer(backendApi, team.owner, conversation.id, inputs.databaseQuestion);

    const answer = await askAgentForAnswer(backendApi, team.owner, conversation.id, inputs.followUpQuestion);
    const saved = await getConversation(backendApi, team.owner, conversation.id);

    expect(answer.turn.text.length).toBeGreaterThan(0);
    expect(saved.title).toBe(inputs.databaseQuestion);
  });

  test("UTCID03 should take only the first line of a multi-line question as title", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    await askAgentForAnswer(backendApi, team.owner, conversation.id, inputs.twoLineQuestion);

    expect((await getConversation(backendApi, team.owner, conversation.id)).title).toBe(inputs.twoLineTitle);
  });

  test("UTCID04 should keep a title of exactly 48 characters", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);
    const question = "x".repeat(TITLE_LENGTH_MAX);

    await askAgentForAnswer(backendApi, team.owner, conversation.id, question);

    expect((await getConversation(backendApi, team.owner, conversation.id)).title).toBe(question);
  });

  test("UTCID05 should shorten a 49-character title to 47 characters and an ellipsis", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    await askAgentForAnswer(backendApi, team.owner, conversation.id, "y".repeat(TITLE_LENGTH_MAX + 1));

    expect((await getConversation(backendApi, team.owner, conversation.id)).title).toBe(`${"y".repeat(TITLE_LENGTH_MAX - 1)}…`);
  });

  test("UTCID06 should refuse a question made of spaces only", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    await expectApiError(await askAgent(backendApi, team.owner, conversation.id, "   "), 400, "EMPTY", messages.askAgent.empty);
  });

  test("UTCID07 should refuse an empty question", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    await expectApiError(await askAgent(backendApi, team.owner, conversation.id, ""), 400, "VALIDATION_ERROR");
  });

  test("UTCID08 should answer a question of exactly 20 000 characters", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    const answer = await askAgentForAnswer(backendApi, team.owner, conversation.id, "q".repeat(QUESTION_LENGTH_MAX));

    expect(answer.turn).toMatchObject({ role: "assistant" });
    expect(answer.turn.error).toBeUndefined();
  });

  test("UTCID09 should refuse a question of 20 001 characters", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    const response = await askAgent(backendApi, team.owner, conversation.id, "q".repeat(QUESTION_LENGTH_MAX + 1));

    await expectApiError(response, 400, "VALIDATION_ERROR");
  });

  test("UTCID10 should hide another person's conversation", async ({ backendApi, team }) => {
    const conversation = await backendApi.createConversation(team.owner);

    const response = await askAgent(backendApi, team.member, conversation.id, inputs.greeting);

    await expectApiError(response, 404, "NOT_FOUND", messages.askAgent.conversationNotFound);
  });

  test("UTCID11 should ask for an API key first", async ({ backendApi, createUser }) => {
    const withoutKey = await createUser("Long");
    const conversation = await backendApi.createConversation(withoutKey);

    const response = await askAgent(backendApi, withoutKey, conversation.id, inputs.greeting);

    await expectApiError(response, 409, "NO_KEY", messages.askAgent.noKey);
  });
});
