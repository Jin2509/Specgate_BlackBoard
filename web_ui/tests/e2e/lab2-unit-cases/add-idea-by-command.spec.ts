// Runs the Lab 2 unit test cases of AddIdeaByCommand (parse, run, add_item) by posting /idea and /note in #chung.
import { format } from "@/lib/i18n";

import messages from "./expected-messages.json";
import { expectSuccess, listBoardItems, postMessage, type BoardItem } from "./unit-case-api";
import type { BackendApi, TestUser, TestWorkspace } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const BODY_LENGTH_MAX = 4_000;
const BOARD_ITEMS_BEFORE = 2;

interface PostedMessage {
  senderKind: string;
  text: string;
}

async function prepareBoard(backendApi: BackendApi, owner: TestUser, workspace: TestWorkspace): Promise<void> {
  await backendApi.createBoardItem(owner, workspace, "Thẻ có sẵn #1");
  await backendApi.createBoardItem(owner, workspace, "Thẻ có sẵn #2", "note");
}

async function sendCommand(
  backendApi: BackendApi,
  user: TestUser,
  workspace: TestWorkspace,
  text: string,
): Promise<{ posted: PostedMessage[]; items: BoardItem[] }> {
  const { messages: posted } = await expectSuccess<{ messages: PostedMessage[] }>(
    await postMessage(backendApi, user, workspace, { text }),
  );
  return { posted, items: await listBoardItems(backendApi, user, workspace) };
}

test.describe("AddIdeaByCommand", { tag: ["@lab2", "@AddIdeaByCommand"] }, () => {
  test.beforeEach(async ({ backendApi, team }) => {
    await prepareBoard(backendApi, team.owner, team.workspace);
  });

  test("UTCID01 should add idea #3 by Long and confirm it", async ({ backendApi, team }) => {
    test.info().annotations.push({
      type: "changed-requirement",
      description: 'Lab 2 ghi "cột Đề xuất"; từ commit f6d1944 bảng chỉ còn ba cột nên ý mới vào cột Đang bàn.',
    });
    const body = "Dùng SQLite cho bản demo";

    const { posted, items } = await sendCommand(backendApi, team.member, team.workspace, `/idea ${body}`);

    expect(posted[1]).toMatchObject({
      senderKind: "system",
      text: format(messages.addIdeaByCommand.ideaAdded, { number: 3, body }),
    });
    expect(items[2]).toMatchObject({ number: 3, kind: "idea", status: "discussing", body, createdBy: { id: team.member.id } });
  });

  test("UTCID02 should add a note outside the columns and confirm it", async ({ backendApi, team }) => {
    test.info().annotations.push({
      type: "isolated-case",
      description: "Lab 2 ghi thẻ #4 vì chạy nối tiếp sau UTCID01; ở đây mỗi ca có bảng riêng nên ghi chú là thẻ #3.",
    });
    const body = "Họp nhóm lúc 9h thứ Hai";

    const { posted, items } = await sendCommand(backendApi, team.member, team.workspace, `/note ${body}`);

    expect(posted[1].text).toBe(format(messages.addIdeaByCommand.noteAdded, { number: 3, body }));
    expect(items[2]).toMatchObject({ number: 3, kind: "note", status: null, body });
  });

  test("UTCID03 should explain the usage when /idea has no content", async ({ backendApi, team }) => {
    const { posted, items } = await sendCommand(backendApi, team.member, team.workspace, "/idea");

    expect(posted[1].text).toBe(messages.addIdeaByCommand.ideaUsage);
    expect(items).toHaveLength(BOARD_ITEMS_BEFORE);
  });

  test("UTCID04 should treat /IDEA in capitals as a plain message", async ({ backendApi, team }) => {
    const { posted, items } = await sendCommand(backendApi, team.member, team.workspace, "/IDEA Dùng SQLite");

    expect(posted).toHaveLength(1);
    expect(items).toHaveLength(BOARD_ITEMS_BEFORE);
  });

  test("UTCID05 should treat a command that is not at the start as a plain message", async ({ backendApi, team }) => {
    const { posted, items } = await sendCommand(backendApi, team.member, team.workspace, "Mình nghĩ /idea Dùng SQLite");

    expect(posted).toHaveLength(1);
    expect(items).toHaveLength(BOARD_ITEMS_BEFORE);
  });

  test("UTCID06 should name an unknown command", async ({ backendApi, team }) => {
    const { posted, items } = await sendCommand(backendApi, team.member, team.workspace, "/ideas Dùng SQLite");

    expect(posted[1].text).toBe(format(messages.addIdeaByCommand.unknownCommand, { command: "/ideas" }));
    expect(items).toHaveLength(BOARD_ITEMS_BEFORE);
  });

  test("UTCID07 should keep both lines of a multi-line idea", async ({ backendApi, team }) => {
    const { items } = await sendCommand(backendApi, team.member, team.workspace, "/idea Dòng một\nDòng hai");

    expect(items[2].body).toBe("Dòng một\nDòng hai");
  });

  test("UTCID08 should keep an idea of exactly 4 000 characters", async ({ backendApi, team }) => {
    const body = "i".repeat(BODY_LENGTH_MAX);

    const { items } = await sendCommand(backendApi, team.member, team.workspace, `/idea ${body}`);

    expect(items[2].body).toBe(body);
  });

  test("UTCID09 should keep only the first 4 000 characters of a longer idea", async ({ backendApi, team }) => {
    const body = `${"i".repeat(BODY_LENGTH_MAX)}z`;

    const { items } = await sendCommand(backendApi, team.member, team.workspace, `/idea ${body}`);

    expect(items[2].body).toBe(body.slice(0, BODY_LENGTH_MAX));
  });
});
