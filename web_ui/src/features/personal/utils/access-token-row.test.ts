// Tests how access tokens become list rows: order, revoked state and formatted dates.
import { describe, expect, it } from "vitest";

import type { AccessToken } from "@/types/access-token";

import { toAccessTokenRows } from "./access-token-row";

function createToken(overrides: Partial<AccessToken>): AccessToken {
  return {
    id: "t1",
    name: "laptop",
    prefix: "sgt_abcdefgh",
    scopes: ["read"],
    createdAt: "2026-12-01T08:00:00+00:00",
    lastUsedAt: null,
    expiresAt: null,
    revokedAt: null,
    ...overrides,
  };
}

const formatDate = (iso: string | null): string => (iso ? `at ${iso.slice(0, 10)}` : "");

describe("toAccessTokenRows", () => {
  it("should list live tokens before revoked ones, newest first", () => {
    const rows = toAccessTokenRows(
      [
        createToken({ id: "old", createdAt: "2026-11-01T00:00:00+00:00" }),
        createToken({ id: "revoked", createdAt: "2026-12-03T00:00:00+00:00", revokedAt: "2026-12-04T00:00:00+00:00" }),
        createToken({ id: "new", createdAt: "2026-12-02T00:00:00+00:00" }),
      ],
      formatDate,
    );
    expect(rows.map((row) => row.id)).toEqual(["new", "old", "revoked"]);
  });

  it("should mark a revoked token and format its dates", () => {
    const [row] = toAccessTokenRows(
      [createToken({ lastUsedAt: "2026-12-02T09:00:00+00:00", revokedAt: "2026-12-03T10:00:00+00:00" })],
      formatDate,
    );
    expect(row).toMatchObject({
      isRevoked: true,
      createdLabel: "at 2026-12-01",
      lastUsedLabel: "at 2026-12-02",
      revokedLabel: "at 2026-12-03",
    });
  });

  it("should leave the last-used label empty when the token was never used", () => {
    const [row] = toAccessTokenRows([createToken({})], formatDate);
    expect(row.lastUsedLabel).toBe("");
    expect(row).not.toHaveProperty("createdAt");
  });
});
