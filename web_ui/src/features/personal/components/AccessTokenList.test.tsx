// Tests that the access token list offers to delete revoked tokens only when there are some, after a confirmation.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";

import { AccessTokenList } from "./AccessTokenList";
import type { AccessTokenRow } from "../utils/access-token-row";

const actions = vi.hoisted(() => ({ deleteRevokedAccessTokens: vi.fn(), revokeAccessToken: vi.fn() }));

vi.mock("../api/access-token-actions", () => actions);

const LIVE_ROW: AccessTokenRow = {
  id: "live",
  name: "Claude Code on laptop",
  prefix: "sgt_live0000",
  isRevoked: false,
  createdLabel: "01/12",
  lastUsedLabel: "",
  revokedLabel: "",
};
const REVOKED_ROW: AccessTokenRow = { ...LIVE_ROW, id: "old", name: "Old laptop", isRevoked: true, revokedLabel: "02/12" };

describe("AccessTokenList", () => {
  afterEach(cleanup);

  beforeEach(() => {
    actions.deleteRevokedAccessTokens.mockReset().mockResolvedValue({});
  });

  it("should not offer to delete when no token is revoked", () => {
    render(<AccessTokenList rows={[LIVE_ROW]} />);

    expect(screen.queryByRole("button", { name: format(t.accessTokens.deleteRevoked, { count: 1 }) })).toBeNull();
  });

  it("should delete the revoked tokens only after the confirmation", async () => {
    render(<AccessTokenList rows={[LIVE_ROW, REVOKED_ROW]} />);

    fireEvent.click(screen.getByRole("button", { name: format(t.accessTokens.deleteRevoked, { count: 1 }) }));
    expect(actions.deleteRevokedAccessTokens).not.toHaveBeenCalled();
    expect(screen.getByText(format(t.accessTokens.deleteRevokedTitle, { count: 1 }))).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: t.accessTokens.deleteRevokedConfirm }));
    await waitFor(() => expect(actions.deleteRevokedAccessTokens).toHaveBeenCalledTimes(1));
  });
});
