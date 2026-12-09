// Renders the summary the backend builds from the idea board as it is now, or an empty state when it cannot.
import type { ReactNode } from "react";

import { PageBody } from "@/components/PageBody";
import { PageHeader } from "@/components/PageHeader";
import { PageLayout } from "@/components/PageLayout";
import { t } from "@/lib/i18n";
import type { Brief } from "@/types/board";
import { cn } from "@/utils/cn";
import { toContentWidthClassName } from "@/utils/content-width";

import { BriefActions } from "./BriefActions";
import { BriefEmptyState } from "./BriefEmptyState";
import { BriefOverview } from "./BriefOverview";
import { BriefRow } from "./BriefRow";
import { BriefSection } from "./BriefSection";
import { BriefStatusBar } from "./BriefStatusBar";
import { isIdeaPart, toBriefParts, toIdeaPeople, toIdeaReason, toStatusShares } from "../utils/brief-parts";

export function BriefView({
  workspaceId,
  workspaceName,
  brief,
  meta,
  isOwner,
  guide,
}: {
  workspaceId: string;
  workspaceName: string;
  brief: Brief | null;
  meta: string;
  isOwner: boolean;
  /** The mascot's tip for this page, rendered on the server. */
  guide?: ReactNode;
}) {
  return (
    <PageLayout>
      <PageHeader
        title={t.brief.pageTitle}
        meta={t.brief.pageMeta}
        actions={<BriefActions markdown={brief?.markdown ?? null} />}
      />
      <PageBody>
        {guide}
        {brief ? (
          <BriefArticle brief={brief} meta={meta} tasksHref={`/w/${workspaceId}/tasks`} />
        ) : (
          <BriefEmptyState workspaceName={workspaceName} isOwner={isOwner} />
        )}
      </PageBody>
    </PageLayout>
  );
}

function BriefArticle({ brief, meta, tasksHref }: { brief: Brief; meta: string; tasksHref: string }) {
  const parts = toBriefParts(brief);

  return (
    <article
      className={cn(
        toContentWidthClassName("wide"),
        "grid grid-cols-1 gap-8 py-2 @4xl:grid-cols-[minmax(0,1fr)_15rem] @4xl:gap-x-10 @4xl:gap-y-10",
      )}
    >
      <header className="grid min-w-0 gap-5 @4xl:col-start-1">
        <div>
          <p className="text-[0.6875rem] font-semibold tracking-wider text-subtle uppercase">{t.brief.pageTitle}</p>
          <h2 className="mt-1.5 text-2xl leading-tight font-bold text-foreground @3xl:text-[1.75rem]">{brief.title}</h2>
        </div>
        <div className="rounded-xl border border-border bg-card px-5 py-4">
          <p className="text-[0.6875rem] font-semibold tracking-wider text-subtle uppercase">{t.brief.problem}</p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed whitespace-pre-line text-foreground">{brief.brief}</p>
        </div>
        <BriefStatusBar shares={toStatusShares(parts)} />
      </header>

      <aside className="@4xl:col-start-2 @4xl:row-span-2 @4xl:row-start-1">
        <div className="@4xl:sticky @4xl:top-2">
          <BriefOverview parts={parts} meta={meta} />
        </div>
      </aside>

      <div className="grid min-w-0 grid-cols-1 gap-10 @4xl:col-start-1">
        {parts.map((part) => (
          <BriefSection
            key={part.id}
            id={part.id}
            title={part.title}
            count={part.rows.length}
            tone={part.tone}
            emptyText={part.emptyText}
          >
            {part.rows.map((idea, index) => (
              <BriefRow
                key={`${part.id}-${idea.number}-${index}`}
                number={isIdeaPart(part) ? idea.number : undefined}
                body={idea.body}
                reason={toIdeaReason(part, idea)}
                people={toIdeaPeople(part, idea)}
                progress={part.tone === "decided" ? (idea.progress ?? null) : null}
                tasksHref={tasksHref}
                isMuted={part.tone === "rejected"}
              />
            ))}
          </BriefSection>
        ))}
      </div>
    </article>
  );
}
