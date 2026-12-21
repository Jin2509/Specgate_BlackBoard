// Runs the Lab 2 unit test cases of ClassifyPassage (passage_status) through the labels of a saved private highlight.
import { askAgentForAnswer, expectSuccess, toPassageStatus, type PassageStatus, type Turn } from "./unit-case-api";
import type { BackendApi, TestUser } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

// A private highlight reports passage_status(source, original, text) as edited, partial, cutStart and cutEnd.
// The source is the turn the passage came from: the user's question when the case needs an exact source,
// the agent's answer (which quotes the question) when the case needs an edited passage, since only the agent's
// words can be marked as edited.
const SOURCE = "SQLite đủ cho đồ án. Postgres cần khi triển khai. Nên chạy thêm 40 tác vụ.";
const MIDDLE_SENTENCE = "Postgres cần khi triển khai.";

interface SavedPrivateHighlight extends PassageStatus {
  id: string;
}

async function askOnce(
  backendApi: BackendApi,
  user: TestUser,
  question: string,
): Promise<{ id: string; question: Turn; answer: Turn }> {
  const { id } = await backendApi.createConversation(user);
  const { user: questionTurn, turn } = await askAgentForAnswer(backendApi, user, id, question);
  return { id, question: questionTurn, answer: turn };
}

async function saveHighlight(backendApi: BackendApi, user: TestUser, conversationId: string, turn: Turn, text: string) {
  return expectSuccess<SavedPrivateHighlight>(
    await backendApi.call("POST", "/private-highlights", {
      token: user.token,
      body: { conversationId, turnId: turn.id, text, color: "yellow" },
    }),
  );
}

async function classifyQuestionPassage(backendApi: BackendApi, user: TestUser, source: string, text: string) {
  const conversation = await askOnce(backendApi, user, source);
  return toPassageStatus(await saveHighlight(backendApi, user, conversation.id, conversation.question, text));
}

async function classifyEditedAnswerPassage(backendApi: BackendApi, user: TestUser, editedText: string) {
  const conversation = await askOnce(backendApi, user, SOURCE);
  const saved = await saveHighlight(backendApi, user, conversation.id, conversation.answer, MIDDLE_SENTENCE);
  const edited = await backendApi.callJson<SavedPrivateHighlight>("PATCH", `/private-highlights/${saved.id}`, {
    token: user.token,
    body: { text: editedText },
  });
  return toPassageStatus(edited);
}

function status(edited: boolean, partial: boolean, cutStart: boolean, cutEnd: boolean): PassageStatus {
  return { edited, partial, cutStart, cutEnd };
}

test.describe("ClassifyPassage", { tag: ["@lab2", "@ClassifyPassage"] }, () => {
  test("UTCID01 should report the whole source as verbatim and complete", async ({ backendApi, team }) => {
    expect(await classifyQuestionPassage(backendApi, team.owner, SOURCE, SOURCE)).toEqual(status(false, false, false, false));
  });

  test("UTCID02 should report one whole sentence in the middle as cut at both ends, not partial", async ({
    backendApi,
    team,
  }) => {
    expect(await classifyQuestionPassage(backendApi, team.owner, SOURCE, MIDDLE_SENTENCE)).toEqual(
      status(false, false, true, true),
    );
  });

  test("UTCID03 should report a passage cut mid-sentence as partial", async ({ backendApi, team }) => {
    expect(await classifyQuestionPassage(backendApi, team.owner, SOURCE, "Postgres cần khi")).toEqual(
      status(false, true, true, true),
    );
  });

  test("UTCID04 should ignore extra spaces and a line break", async ({ backendApi, team }) => {
    expect(await classifyQuestionPassage(backendApi, team.owner, SOURCE, "Postgres   cần khi\ntriển khai.")).toEqual(
      status(false, false, true, true),
    );
  });

  test("UTCID05 should ignore bold Markdown in the source", async ({ backendApi, team }) => {
    const boldSource = "SQLite đủ cho đồ án. **Postgres** cần khi triển khai. Nên chạy thêm 40 tác vụ.";

    expect(await classifyQuestionPassage(backendApi, team.owner, boldSource, MIDDLE_SENTENCE)).toEqual(
      status(false, false, true, true),
    );
  });

  test("UTCID06 should report a changed word as edited", async ({ backendApi, team }) => {
    expect(await classifyEditedAnswerPassage(backendApi, team.owner, "Postgres cần khi demo.")).toEqual(
      status(true, false, false, false),
    );
  });

  test("UTCID07 should report a word deleted in the middle as edited", async ({ backendApi, team }) => {
    expect(await classifyEditedAnswerPassage(backendApi, team.owner, "SQLite cho đồ án.")).toEqual(
      status(true, false, false, false),
    );
  });

  test("UTCID08 should stop at the end of a line without calling it partial", async ({ backendApi, team }) => {
    expect(
      await classifyQuestionPassage(backendApi, team.owner, "Ý 1: dùng SQLite\nÝ 2: dùng Postgres", "Ý 1: dùng SQLite"),
    ).toEqual(status(false, false, false, true));
  });

  test("UTCID09 should fall back to the first saved text when there is no source", () => {
    test.skip(
      true,
      "Không tạo được qua API: highlight lấy từ hội thoại luôn lưu câu gốc; highlight không có câu gốc chỉ sinh ra từ " +
        'bản "Tóm tắt tin cũ", với chữ do agent giả viết, nên không dựng được bản lưu "Đủ dùng cho đồ án." của ca này.',
    );
  });
});
