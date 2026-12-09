"use client";
// Shows every shared workspace the user has joined or asked to join, with live unread and join-request counts.
import { Compass } from "lucide-react";
import Link from "next/link";

import { useWorkspaceBadges } from "@/features/workspace";
import { format, t } from "@/lib/i18n";
import type { JoinRequest } from "@/types/join";
import type { RailWorkspace } from "@/types/workspace";
import { toSharedHomePath } from "@/utils/route-paths";

import { PendingWorkspaceCard, WorkspaceCard } from "./WorkspaceCard";

export function WorkspaceOverview({
  workspaces,
  pendingJoins,
  lastSharedPath,
  explorePath,
}: {
  workspaces: RailWorkspace[];
  pendingJoins: JoinRequest[];
  lastSharedPath: string | null;
  explorePath: string;
}) {
  const lastOpenedWorkspaceId = workspaces.find((workspace) => lastSharedPath?.startsWith(`/w/${workspace.id}/`))?.id ?? null;
  const badgesByWorkspaceId = useWorkspaceBadges();
  const orderedWorkspaces = [...workspaces].sort(
    (first, second) => Number(second.id === lastOpenedWorkspaceId) - Number(first.id === lastOpenedWorkspaceId),
  );
  const isEmpty = workspaces.length === 0 && pendingJoins.length === 0;

  return (
    <section aria-labelledby="shared-workspaces-heading" className="w-full max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="shared-workspaces-heading" className="text-lg font-semibold text-sidebar-accent-foreground">
            {t.home.sharedHeading}
          </h2>
          <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
            {workspaces.length > 0 ? format(t.home.sharedSummary, { count: workspaces.length }) : t.home.sharedEmpty}
          </p>
        </div>
        {isEmpty ? null : (
          <Link
            href={explorePath}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[0.8125rem] font-medium text-primary hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Compass className="size-4" />
            {t.home.exploreMore}
          </Link>
        )}
      </div>

      {isEmpty ? (
        <div className="mt-4 flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-8 text-center">
          <Link
            href={explorePath}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-[0.875rem] font-medium text-primary-foreground hover:bg-primary-strong focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Compass className="size-4" />
            {t.home.findTeam}
          </Link>
          <p className="max-w-md text-[0.8125rem] text-subtle">{t.home.noTeamHint}</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {orderedWorkspaces.map((workspace) => (
            <li key={workspace.id} className="flex">
              <WorkspaceCard
                workspace={withLiveBadges(workspace, badgesByWorkspaceId?.get(workspace.id))}
                href={workspace.id === lastOpenedWorkspaceId && lastSharedPath ? lastSharedPath : toSharedHomePath(workspace.id)}
                isLastOpened={workspace.id === lastOpenedWorkspaceId}
              />
            </li>
          ))}
          {pendingJoins.map((joinRequest) => (
            <li key={joinRequest.id} className="flex">
              <PendingWorkspaceCard
                name={joinRequest.workspaceName ?? t.workspace.workspaceFallback}
                short={joinRequest.workspace?.short ?? "?"}
                href={`/join/${joinRequest.id}`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function withLiveBadges(workspace: RailWorkspace, badges: RailWorkspace | undefined): RailWorkspace {
  if (!badges) return workspace;
  return {
    ...workspace,
    unread: badges.unread,
    unreadCount: badges.unreadCount,
    mentioned: badges.mentioned,
    pendingRequests: badges.pendingRequests,
  };
}
