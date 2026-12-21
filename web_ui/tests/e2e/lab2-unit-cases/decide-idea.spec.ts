// Runs the Lab 2 unit test cases of DecideIdea (decide) through PUT /workspaces/{id}/board/{number}/decision.
import { format } from "@/lib/i18n";

import messages from "./expected-messages.json";
import { expectApiError, expectSuccess, type BoardItem } from "./unit-case-api";
import type { BackendApi, TestUser, TestWorkspace } from "../fixtures/backend-api";
import { expect, test } from "../fixtures/test";

const REASON_LENGTH_MAX = 2_000;

function decide(
  backendApi: BackendApi,
  user: TestUser,
  workspace: TestWorkspace,
  itemNumber: number,
  body: { decision: string; reason: string },
) {
  return backendApi.call("PUT", `/workspaces/${workspace.id}/board/${itemNumber}/decision`, { token: user.token, body });
}

test.describe("DecideIdea", { tag: ["@lab2", "@DecideIdea"] }, () => {
  test("UTCID01 should decide an idea with its reason, decider and time", async ({ backendApi, team }) => {
    test.info().annotations.push({
      type: "approximation",
      description: "Ca gốc cố định đồng hồ 09/12/2026 10:00 UTC; qua API chỉ kiểm thời điểm chốt nằm trong lúc gọi.",
    });
    const idea = await backendApi.createBoardItem(team.owner, team.workspace, "Dùng SQLite");
    const before = Date.now();

    const decided = await expectSuccess<BoardItem>(
      await decide(backendApi, team.owner, team.workspace, idea.number, { decision: "decided", reason: "Đủ nhanh cho đồ án" }),
    );

    expect(decided).toMatchObject({ status: "decided", reason: "Đủ nhanh cho đồ án", decidedBy: { id: team.owner.id } });
    const decidedAt = Date.parse(decided.decidedBy?.at ?? "");
    expect(decidedAt).toBeGreaterThanOrEqual(before - 1_000);
    expect(decidedAt).toBeLessThanOrEqual(Date.now() + 1_000);
  });

  test("UTCID02 should reject an idea and squeeze the spaces of the reason", async ({ backendApi, team }) => {
    const idea = await backendApi.createBoardItem(team.owner, team.workspace, "Dùng Postgres");

    const rejected = await expectSuccess<BoardItem>(
      await decide(backendApi, team.owner, team.workspace, idea.number, {
        decision: "rejected",
        reason: "  Quá   tốn\nchi phí ",
      }),
    );

    expect(rejected).toMatchObject({ status: "rejected", reason: "Quá tốn chi phí" });
  });

  test("UTCID03 should keep a reason of exactly 2 000 characters", async ({ backendApi, team }) => {
    const idea = await backendApi.createBoardItem(team.owner, team.workspace, "Dùng SQLite");
    const reason = "x".repeat(REASON_LENGTH_MAX);

    const decided = await expectSuccess<BoardItem>(
      await decide(backendApi, team.owner, team.workspace, idea.number, { decision: "decided", reason }),
    );

    expect(decided.reason).toBe(reason);
  });

  test("UTCID04 should keep only the first 2 000 characters of a longer reason", async ({ backendApi, team }) => {
    const idea = await backendApi.createBoardItem(team.owner, team.workspace, "Dùng SQLite");

    const decided = await expectSuccess<BoardItem>(
      await decide(backendApi, team.owner, team.workspace, idea.number, {
        decision: "decided",
        reason: "x".repeat(REASON_LENGTH_MAX + 1),
      }),
    );

    expect(decided.reason).toBe("x".repeat(REASON_LENGTH_MAX));
  });

  test("UTCID05 should refuse a member", async ({ backendApi, team }) => {
    const idea = await backendApi.createBoardItem(team.owner, team.workspace, "Dùng SQLite");

    const response = await decide(backendApi, team.member, team.workspace, idea.number, { decision: "decided", reason: "Đổi ý" });

    await expectApiError(response, 403, "FORBIDDEN", messages.decideIdea.ownerOnly);
  });

  test("UTCID06 should refuse a decision other than decided or rejected", async ({ backendApi, team }) => {
    test.info().annotations.push({
      type: "message-differs",
      description:
        'Qua API, bước kiểm dữ liệu vào chặn "approved" trước khi tới hàm decide, nên thông báo là thông báo kiểm dữ liệu ' +
        'chung thay cho "Quyết định phải là chốt hoặc loại."; ca chỉ kiểm mã 400 VALIDATION_ERROR.',
    });
    const idea = await backendApi.createBoardItem(team.owner, team.workspace, "Dùng SQLite");

    const response = await decide(backendApi, team.owner, team.workspace, idea.number, { decision: "approved", reason: "Đổi ý" });

    await expectApiError(response, 400, "VALIDATION_ERROR");
  });

  test("UTCID07 should refuse a note", async ({ backendApi, team }) => {
    const note = await backendApi.createBoardItem(team.owner, team.workspace, "Họp lúc 9h", "note");

    const response = await decide(backendApi, team.owner, team.workspace, note.number, { decision: "decided", reason: "Đổi ý" });

    await expectApiError(response, 400, "NOT_AN_IDEA", format(messages.decideIdea.notAnIdea, { number: note.number }));
  });

  test("UTCID08 should refuse to decide again an idea that is already decided", async ({ backendApi, team }) => {
    test.info().annotations.push({
      type: "changed-requirement",
      description:
        'Lab 2 ghi thông báo "Ý #3 đã chốt, không đổi được nữa." (ca N/A, lỗi DFID01). Từ commit f6d1944 ý đã đóng mở lại ' +
        "được, nên thông báo hiện tại hướng dẫn đưa ý về Đang bàn trước.",
    });
    const idea = await backendApi.createBoardItem(team.owner, team.workspace, "Dùng SQLite");
    await expectSuccess(
      await decide(backendApi, team.owner, team.workspace, idea.number, { decision: "decided", reason: "Chốt" }),
    );

    const response = await decide(backendApi, team.owner, team.workspace, idea.number, { decision: "rejected", reason: "Đổi ý" });

    await expectApiError(response, 409, "ALREADY_DECIDED", format(messages.decideIdea.alreadyDecided, { number: idea.number }));
  });

  test("UTCID09 should require a reason that is not only spaces", async ({ backendApi, team }) => {
    const idea = await backendApi.createBoardItem(team.owner, team.workspace, "Dùng SQLite");

    const response = await decide(backendApi, team.owner, team.workspace, idea.number, { decision: "decided", reason: "   " });

    await expectApiError(response, 400, "REASON_REQUIRED", messages.decideIdea.reasonRequired);
  });
});
