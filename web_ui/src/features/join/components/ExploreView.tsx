"use client";
// Lets a person find shared workspaces: enter a join code, search, and ask to join straight from a card.
import { Compass, Search, TriangleAlert } from "lucide-react";
import { useState, type ReactNode } from "react";

import { PageBody } from "@/components/PageBody";
import { PageHeader } from "@/components/PageHeader";
import { PageLayout } from "@/components/PageLayout";
import { format, t } from "@/lib/i18n";
import type { ExploreCard } from "@/types/join";

import { ExploreCardItem } from "./ExploreCardItem";
import { JoinCodeForm } from "./JoinCodeForm";
import { JoinRequestForm } from "./JoinRequestForm";
import { searchWorkspaces } from "../utils/search-workspaces";

/** `preselected` is the workspace a non-member just tried to open; its card is highlighted. */
export function ExploreView({
  workspaces,
  preselected,
  guide,
}: {
  workspaces: ExploreCard[];
  preselected: ExploreCard | null;
  /** The mascot's tip for this page, rendered on the server. */
  guide?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [askingId, setAskingId] = useState<string | null>(null);
  const blockedWorkspace = preselected && preselected.relation !== "member" ? preselected : null;
  const allWorkspaces =
    preselected && !workspaces.some((workspace) => workspace.id === preselected.id) ? [preselected, ...workspaces] : workspaces;
  const shownWorkspaces = searchWorkspaces(allWorkspaces, query);
  const askingWorkspace = allWorkspaces.find((workspace) => workspace.id === askingId);

  return (
    <PageLayout>
      <PageHeader
        icon={<Compass />}
        title={t.join.explorePageTitle}
        meta={format(t.join.exploreMeta, { count: workspaces.length })}
      />
      <PageBody className="flex flex-col gap-6">
        {guide}
        <div className="@container flex min-w-0 flex-col gap-4">
          {blockedWorkspace ? (
            <p role="alert" className="flex items-start gap-2 rounded-lg bg-proposed-soft px-4 py-3 text-sm text-foreground">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-proposed" />
              {format(t.join.notMemberAlert, { name: blockedWorkspace.name })}
            </p>
          ) : null}
          <div>
            <h2 className="text-xl font-bold text-sidebar-accent-foreground">{t.join.exploreHeading}</h2>
            <p className="mt-1 text-sm text-subtle">{t.join.exploreLead}</p>
          </div>
          <div className="grid items-start gap-2 @xl:grid-cols-2">
            <JoinCodeForm />
            <div className="flex items-center gap-2 self-center rounded-md bg-input px-3">
              <Search className="size-4 shrink-0 text-subtle" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.join.searchPlaceholder}
                aria-label={t.join.searchLabel}
                className="h-10 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-subtle"
              />
            </div>
          </div>
          <div className="grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-3">
            {shownWorkspaces.map((workspace) => (
              <ExploreCardItem
                key={workspace.id}
                workspace={workspace}
                isHighlighted={workspace.id === blockedWorkspace?.id}
                onAsk={() => setAskingId(workspace.id)}
              />
            ))}
          </div>
          {shownWorkspaces.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-subtle">
              {allWorkspaces.length === 0 ? t.join.noOpenWorkspaces : format(t.join.noMatch, { query: query.trim() })}
            </p>
          ) : null}
        </div>

        {askingWorkspace ? <JoinRequestForm target={askingWorkspace} onClose={() => setAskingId(null)} /> : null}
      </PageBody>
    </PageLayout>
  );
}
