// Lists the Lab 2 unit test cases of MoveIdeaToDiscussing, whose function and Proposed column no longer exist.
import { test } from "../fixtures/test";

const REMOVED_FUNCTION =
  "N/A: commit f6d1944 bỏ cột Đề xuất và hàm move_to_discussing; ý mới vào thẳng cột Đang bàn nên không còn gì để chuyển.";

test.describe("MoveIdeaToDiscussing", { tag: ["@lab2", "@MoveIdeaToDiscussing"] }, () => {
  test("UTCID01 should move a proposed idea to Discussing", () => {
    test.skip(true, REMOVED_FUNCTION);
  });

  test("UTCID02 should refuse a member", () => {
    test.skip(true, REMOVED_FUNCTION);
  });

  test("UTCID03 should refuse an idea already in Discussing", () => {
    test.skip(true, REMOVED_FUNCTION);
  });

  test("UTCID04 should refuse a decided idea", () => {
    test.skip(true, REMOVED_FUNCTION);
  });

  test("UTCID05 should refuse a note", () => {
    test.skip(true, REMOVED_FUNCTION);
  });
});
