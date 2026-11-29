// Renders the summary the backend builds from the idea board, or an empty state until the owner builds one.
import { Check, FileText, MessagesSquare, StickyNote, X } from "lucide-react";
import type { ReactNode } from "react";

import { PageBody } from "@/components/PageBody";
import { PageHeader } from "@/components/PageHeader";
import { PageLayout } from "@/components/PageLayout";
import { format, t } from "@/lib/i18n";
import type { Brief, BriefRow as BriefIdea } from "@/types/board";
import { cn } from "@/utils/cn";
import { toContentWidthClassName } from "@/utils/content-width";
import { TONE_CLASSES, type Tone } from "@/utils/tone";

import { BriefActions, BriefRebuildButton } from "./BriefActions";
import { BriefRow } from "./BriefRow";
import { BriefSection } from "./BriefSection";

export function BriefView({
  workspaceId,
  workspaceName,
  brief,
  meta,
  canRebuild,
}: {
  workspaceId: string;
  workspaceName: string;
  brief: Brief | null;
  meta: string;
  canRebuild: boolean;
}) {
  return (
    <PageLayout>
      <PageHeader
        icon={<FileText />}
        title={t.brief.pageTitle}
        meta={t.brief.pageMeta}
        actions={<BriefActions markdown={brief?.markdown ?? null} />}
      />
      <PageBody>
        {brief ? (
          <BriefArticle
            brief={brief}
            meta={meta}
            rebuild={canRebuild ? <BriefRebuildButton workspaceId={workspaceId} hasBrief /> : null}
          />
        ) : (
          <div className="mx-auto max-w-xl rounded-lg border border-dashed border-border px-6 py-10 text-center">
            <FileText className="mx-auto size-8 text-subtle" />
            <h2 className="mt-3 text-lg font-semibold text-sidebar-accent-foreground">
              {format(t.brief.emptyTitle, { name: workspaceName })}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{canRebuild ? t.brief.emptyOwner : t.brief.emptyMember}</p>
            {canRebuild ? (
              <div className="mt-4">
                <BriefRebuildButton workspaceId={workspaceId} hasBrief={false} />
              </div>
            ) : null}
          </div>
        )}
      </PageBody>
    </PageLayout>
  );
}

interface BriefPart {
  id: string;
  icon: ReactNode;
  title: string;
  tone: Tone;
  rows: BriefIdea[];
  emptyText: string;
}

function toParts(brief: Brief): BriefPart[] {
  return [
    {
      id: "brief-decided",
      icon: <Check />,
      title: t.brief.decided,
      tone: "decided",
      rows: brief.decided,
      emptyText: t.brief.noneDecided,
    },
    {
      id: "brief-discussing",
      icon: <MessagesSquare />,
      title: t.brief.discussing,
      tone: "discussing",
      rows: brief.discussing,
      emptyText: t.brief.noneDiscussing,
    },
    {
      id: "brief-rejected",
      icon: <X />,
      title: t.brief.rejected,
      tone: "rejected",
      rows: brief.rejected,
      emptyText: t.brief.noneRejected,
    },
    {
      id: "brief-notes",
      icon: <StickyNote />,
      title: t.brief.notes,
      tone: "neutral",
      rows: brief.notes,
      emptyText: t.brief.noNotes,
    },
  ];
}

function toReason(part: BriefPart, idea: BriefIdea): string | null {
  if (!idea.reason || part.tone === "discussing" || part.tone === "neutral") return null;
  return format(t.brief.reason, { reason: idea.reason });
}

function toPeople(part: BriefPart, idea: BriefIdea): string {
  const raised = format(t.brief.raisedBy, { name: idea.authorName });
  if ((part.tone === "decided" || part.tone === "rejected") && idea.deciderName) {
    return `${raised} · ${format(part.tone === "decided" ? t.brief.decidedBy : t.brief.rejectedBy, { name: idea.deciderName })}`;
  }
  return raised;
}

function BriefArticle({ brief, meta, rebuild }: { brief: Brief; meta: string; rebuild: ReactNode }) {
  const parts = toParts(brief);
  return (
    <article className={cn(toContentWidthClassName("reading"), "space-y-5")}>
      <header className="rounded-xl border border-border bg-card px-5 py-5 md:px-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-sidebar-accent-foreground md:text-2xl">{brief.title}</h2>
            <p className="mt-1 text-xs text-subtle">{meta}</p>
          </div>
          {rebuild ?? <p className="text-xs text-subtle">{t.brief.ownerBuilds}</p>}
        </div>
        <div className="mt-4 rounded-lg border-l-[3px] border-primary bg-muted px-4 py-3">
          <p className="text-xs font-semibold text-subtle">{t.brief.problem}</p>
          <p className="mt-1 text-[0.9375rem] leading-relaxed whitespace-pre-line text-foreground">{brief.brief}</p>
        </div>
        {rebuild ? <p className="mt-3 text-xs text-subtle">{t.brief.rebuildHint}</p> : null}
        <nav aria-label={t.brief.overview} className="mt-4 grid grid-cols-2 gap-2 @2xl:grid-cols-4">
          {parts.map((part) => (
            <a
              key={part.id}
              href={`#${part.id}`}
              className={cn(
                "rounded-lg border px-3 py-2 transition-colors hover:bg-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                TONE_CLASSES[part.tone].line,
              )}
            >
              <span className={cn("tabular block text-xl font-bold", TONE_CLASSES[part.tone].text)}>{part.rows.length}</span>
              <span className="block text-xs text-muted-foreground">{part.title}</span>
            </a>
          ))}
        </nav>
      </header>

      {parts.map((part) => (
        <BriefSection
          key={part.id}
          id={part.id}
          icon={part.icon}
          title={part.title}
          count={part.rows.length}
          tone={part.tone}
          emptyText={part.emptyText}
        >
          {part.rows.map((idea, index) => (
            <BriefRow
              key={`${part.id}-${idea.number}-${index}`}
              number={part.tone === "neutral" ? undefined : idea.number}
              body={idea.body}
              reason={toReason(part, idea)}
              people={toPeople(part, idea)}
              tone={part.tone}
              isMuted={part.tone === "rejected"}
            />
          ))}
        </BriefSection>
      ))}
    </article>
  );
}
