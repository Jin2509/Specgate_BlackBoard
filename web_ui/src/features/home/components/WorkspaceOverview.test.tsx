// Tests the home overview of shared workspaces: ordering, live counts, pending requests and the empty state.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { format, t } from "@/lib/i18n";
import type { JoinRequest } from "@/types/join";
import type { RailWorkspace } from "@/types/workspace";

import { WorkspaceOverview } from "./WorkspaceOverview";

const liveBadges = vi.hoisted(() => ({ current: null as ReadonlyMap<string, RailWorkspace> | null }));

vi.mock("@/features/workspace", () => ({ useWorkspaceBadges: () => liveBadges.current }));

const ALPHA: RailWorkspace = { id: "alpha", name: "Alpha", short: "AL", role: "member" };
const BETA: RailWorkspace = { id: "beta", name: "Beta", short: "BE", role: "owner", pendingRequests: 2 };
const EXPLORE_PATH = "/w/personal/explore";

function renderOverview(options: { workspaces?: RailWorkspace[]; pendingJoins?: JoinRequest[]; lastSharedPath?: string | null }) {
  return render(
    <WorkspaceOverview
      workspaces={options.workspaces ?? []}
      pendingJoins={options.pendingJoins ?? []}
      lastSharedPath={options.lastSharedPath ?? null}
      explorePath={EXPLORE_PATH}
    />,
  );
}

function getWorkspaceLink(name: string): HTMLElement {
  return screen.getByRole("link", { name: format(t.home.workWithNamedTeam, { name }) });
}

describe("WorkspaceOverview", () => {
  afterEach(cleanup);

  beforeEach(() => {
    liveBadges.current = null;
  });

  it("should put the last opened workspace first and resume its last channel", () => {
    renderOverview({ workspaces: [ALPHA, BETA], lastSharedPath: "/w/beta/c/design" });

    const links = screen.getAllByRole("link", { name: /Alpha|Beta/ });
    expect(links[0]).toHaveAccessibleName(format(t.home.workWithNamedTeam, { name: "Beta" }));
    expect(getWorkspaceLink("Beta")).toHaveAttribute("href", "/w/beta/c/design");
    expect(within(getWorkspaceLink("Beta")).getByText(t.home.lastOpened)).toBeInTheDocument();
    expect(getWorkspaceLink("Alpha")).toHaveAttribute("href", "/w/alpha/c/chung");
  });

  it("should show the role and waiting join requests of each workspace", () => {
    renderOverview({ workspaces: [ALPHA, BETA] });

    expect(within(getWorkspaceLink("Alpha")).getByText(t.home.roleMember)).toBeInTheDocument();
    expect(within(getWorkspaceLink("Alpha")).getByText(t.home.upToDate)).toBeInTheDocument();
    expect(within(getWorkspaceLink("Beta")).getByText(t.home.roleOwner)).toBeInTheDocument();
    expect(within(getWorkspaceLink("Beta")).getByText(format(t.home.pendingSummary, { count: 2 }))).toBeInTheDocument();
  });

  it("should show live unread counts pushed after the page loaded", () => {
    liveBadges.current = new Map([["alpha", { ...ALPHA, unread: true, unreadCount: 3 }]]);

    renderOverview({ workspaces: [ALPHA] });

    expect(within(getWorkspaceLink("Alpha")).getByText(format(t.home.unreadSummary, { count: 3 }))).toBeInTheDocument();
  });

  it("should list a pending join request with a link to it", () => {
    const joinRequest = { id: "request-1", workspaceName: "Gamma", workspace: null } as JoinRequest;

    renderOverview({ pendingJoins: [joinRequest] });

    const link = screen.getByRole("link", { name: format(t.home.pendingJoinLink, { name: "Gamma" }) });
    expect(link).toHaveAttribute("href", "/join/request-1");
  });

  it("should offer to find a team when the user has no shared workspace", () => {
    renderOverview({});

    expect(screen.getByText(t.home.sharedEmpty)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: t.home.findTeam })).toHaveAttribute("href", EXPLORE_PATH);
    expect(screen.getByText(t.home.noTeamHint)).toBeInTheDocument();
  });
});
