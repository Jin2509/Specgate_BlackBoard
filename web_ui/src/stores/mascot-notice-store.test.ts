// Tests keeping, de-duplicating and clearing the errors held by the corner mascot.
import { afterEach, describe, expect, it } from "vitest";

import { createMascotNotice, deleteMascotNotice, deleteMascotNotices, listMascotNotices } from "./mascot-notice-store";

afterEach(() => deleteMascotNotices());

describe("mascot notice store", () => {
  it("should keep a handed-over message", () => {
    createMascotNotice("Could not save.");
    expect(listMascotNotices().map((notice) => notice.text)).toEqual(["Could not save."]);
  });

  it("should move a repeated message to the newest place instead of repeating it", () => {
    createMascotNotice("Could not save.");
    createMascotNotice("Could not send.");
    createMascotNotice("Could not save.");
    expect(listMascotNotices().map((notice) => notice.text)).toEqual(["Could not send.", "Could not save."]);
  });

  it("should keep only the five newest messages", () => {
    for (const text of ["one", "two", "three", "four", "five", "six"]) createMascotNotice(text);
    expect(listMascotNotices().map((notice) => notice.text)).toEqual(["two", "three", "four", "five", "six"]);
  });

  it("should ignore an empty message", () => {
    createMascotNotice("");
    expect(listMascotNotices()).toEqual([]);
  });

  it("should remove one message the person dismissed", () => {
    createMascotNotice("Could not save.");
    createMascotNotice("Could not send.");
    deleteMascotNotice(listMascotNotices()[0].id);
    expect(listMascotNotices().map((notice) => notice.text)).toEqual(["Could not send."]);
  });
});
