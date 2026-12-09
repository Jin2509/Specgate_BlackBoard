// Shows the summary of the idea board, kept in step with the board and the progress of decided ideas.
import type { Metadata } from "next";
import { Suspense } from "react";

import { MascotTip } from "@/components/MascotTip";
import { getBrief } from "@/features/board/server";
import { BriefView } from "@/features/brief";
import { ContentSkeleton, isOwner } from "@/features/workspace";
import { requireSharedWorkspace } from "@/features/workspace/server";
import { format, t } from "@/lib/i18n";
import { cn } from "@/utils/cn";
import { toContentWidthClassName } from "@/utils/content-width";
import { toDateClock } from "@/utils/date-format";
import { startEarly } from "@/utils/start-early";

export const metadata: Metadata = { title: t.brief.pageTitle };

const TIP_CLASS_NAME = cn(toContentWidthClassName("wide"), "mb-6");

export default function BriefPage(props: PageProps<"/w/[workspaceId]/brief">) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <BriefPageContent {...props} />
    </Suspense>
  );
}

async function BriefPageContent({ params }: PageProps<"/w/[workspaceId]/brief">) {
  const { workspaceId } = await params;
  const pendingBrief = startEarly(getBrief(workspaceId));
  const workspace = await requireSharedWorkspace(params);
  const brief = await pendingBrief;
  const meta = brief ? format(t.brief.liveMeta, { time: toDateClock(brief.builtAt), count: brief.memberCount }) : "";
  return (
    <BriefView
      workspaceId={workspace.id}
      workspaceName={workspace.name}
      brief={brief}
      meta={meta}
      isOwner={isOwner(workspace)}
      guide={
        isOwner(workspace) ? (
          <MascotTip id="briefOwner" text={t.guide.briefOwner} className={TIP_CLASS_NAME} />
        ) : (
          <MascotTip id="briefMember" text={t.guide.briefMember} className={TIP_CLASS_NAME} />
        )
      }
    />
  );
}
