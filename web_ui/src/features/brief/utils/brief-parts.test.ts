// Tests how a brief is split into parts and how reasons, people and status shares are shaped.
import { describe, expect, it } from "vitest";

import { format, t } from "@/lib/i18n";
import type { Brief, BriefRow } from "@/types/board";

import { isIdeaPart, toBriefParts, toIdeaPeople, toIdeaReason, toStatusShares } from "./brief-parts";

function createIdea(overrides: Partial<BriefRow> = {}): BriefRow {
  return { number: 1, body: "Idea", reason: "Fits the scope", authorName: "Lan", deciderName: "Long", ...overrides };
}

function createBrief(counts: { decided: number; discussing: number; rejected: number; notes: number }): Brief {
  const rows = (count: number) => Array.from({ length: count }, (_, index) => createIdea({ number: index + 1 }));
  return {
    id: "brief-1",
    workspaceId: "workspace-1",
    builtAt: "2026-12-09T01:00:00Z",
    builtBy: null,
    title: "Project",
    brief: "Pick a topic",
    memberCount: 2,
    decided: rows(counts.decided),
    discussing: rows(counts.discussing),
    rejected: rows(counts.rejected),
    notes: rows(counts.notes),
    markdown: "# Project",
  };
}

describe("toBriefParts", () => {
  it("should order the parts decided, discussing, rejected, then notes", () => {
    const parts = toBriefParts(createBrief({ decided: 1, discussing: 2, rejected: 3, notes: 4 }));
    expect(parts.map((part) => [part.tone, part.rows.length])).toEqual([
      ["decided", 1],
      ["discussing", 2],
      ["rejected", 3],
      ["neutral", 4],
    ]);
  });

  it("should treat only the notes as a non-idea part", () => {
    const parts = toBriefParts(createBrief({ decided: 0, discussing: 0, rejected: 0, notes: 0 }));
    expect(parts.map(isIdeaPart)).toEqual([true, true, true, false]);
  });
});

describe("toIdeaReason", () => {
  const [decided, discussing] = toBriefParts(createBrief({ decided: 1, discussing: 1, rejected: 0, notes: 0 }));

  it("should show the reason of a decided idea", () => {
    expect(toIdeaReason(decided, createIdea())).toBe("Fits the scope");
  });

  it("should hide the reason of an idea still under discussion", () => {
    expect(toIdeaReason(discussing, createIdea())).toBeNull();
  });

  it("should return null when the reason is empty", () => {
    expect(toIdeaReason(decided, createIdea({ reason: "" }))).toBeNull();
  });
});

describe("toIdeaPeople", () => {
  const [decided, discussing, rejected] = toBriefParts(createBrief({ decided: 1, discussing: 1, rejected: 1, notes: 0 }));
  const raised = format(t.brief.raisedBy, { name: "Lan" });

  it("should name who raised and who decided a decided idea", () => {
    expect(toIdeaPeople(decided, createIdea())).toBe(`${raised} · ${format(t.brief.decidedBy, { name: "Long" })}`);
  });

  it("should name who rejected a rejected idea", () => {
    expect(toIdeaPeople(rejected, createIdea())).toBe(`${raised} · ${format(t.brief.rejectedBy, { name: "Long" })}`);
  });

  it("should name only who raised an idea under discussion", () => {
    expect(toIdeaPeople(discussing, createIdea())).toBe(raised);
  });
});

describe("toStatusShares", () => {
  it("should split the ideas into shares that add up to 100", () => {
    const shares = toStatusShares(toBriefParts(createBrief({ decided: 1, discussing: 1, rejected: 1, notes: 5 })));
    expect(shares.reduce((sum, share) => sum + share.percent, 0)).toBe(100);
  });

  it("should never round a share below zero or the total above 100", () => {
    const shares = toStatusShares(toBriefParts(createBrief({ decided: 1, discussing: 7, rejected: 0, notes: 0 })));
    expect(shares.map((share) => share.percent)).toEqual([13, 87, 0]);
  });

  it("should leave out the notes", () => {
    const shares = toStatusShares(toBriefParts(createBrief({ decided: 2, discussing: 0, rejected: 0, notes: 3 })));
    expect(shares.map((share) => share.tone)).toEqual(["decided", "discussing", "rejected"]);
    expect(shares[0].percent).toBe(100);
  });

  it("should give every share zero when there is no idea", () => {
    const shares = toStatusShares(toBriefParts(createBrief({ decided: 0, discussing: 0, rejected: 0, notes: 2 })));
    expect(shares.every((share) => share.percent === 0)).toBe(true);
  });
});
