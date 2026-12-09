// Lists the private highlights kept from conversations with the agent; only from here does anything reach a team.
import { Highlighter } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";

import { MascotTip } from "@/components/MascotTip";
import { PageBody } from "@/components/PageBody";
import { PageHeader } from "@/components/PageHeader";
import { PageLayout } from "@/components/PageLayout";
import { requireMe } from "@/features/auth/server";
import { PrivateHighlightsView } from "@/features/personal";
import { listConversations, listPrivateHighlights, listSendTargets } from "@/features/personal/server";
import { ContentSkeleton } from "@/features/workspace";
import { requirePersonalWorkspace } from "@/features/workspace/server";
import { format, t } from "@/lib/i18n";
import { cn } from "@/utils/cn";
import { toContentWidthClassName } from "@/utils/content-width";
import { toDayClock } from "@/utils/date-format";
import { toPersonalHomePath } from "@/utils/route-paths";
import { startEarly } from "@/utils/start-early";

export const metadata: Metadata = { title: t.personal.privateHighlights };

export default function PrivateHighlightsPage(props: PageProps<"/w/[workspaceId]/chat/highlights">) {
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <PrivateHighlightsContent {...props} />
    </Suspense>
  );
}

async function PrivateHighlightsContent({ params, searchParams }: PageProps<"/w/[workspaceId]/chat/highlights">) {
  const pendingList = startEarly(listPrivateHighlights());
  const pendingConversations = startEarly(listConversations());
  const [workspace, , query] = await Promise.all([requirePersonalWorkspace(params), requireMe(), searchParams]);
  const [list, conversations, targets] = await Promise.all([pendingList, pendingConversations, listSendTargets()]);

  return (
    <PageLayout>
      <PageHeader
        icon={<Highlighter />}
        title={t.personal.privateHighlights}
        meta={format(t.personal.privateMeta, { total: list.total, limit: list.limit })}
      />
      <PageBody>
        <MascotTip
          id="privateHighlights"
          text={t.guide.privateHighlights}
          className={cn(toContentWidthClassName("reading"), "mb-4")}
        />
        <PrivateHighlightsView
          home={toPersonalHomePath(workspace.id)}
          list={{
            ...list,
            items: list.items.map((highlight) => ({
              ...highlight,
              createdAtLabel: toDayClock(highlight.createdAt),
              sends: highlight.sends.map((send) => ({ ...send, atLabel: toDayClock(send.at) })),
            })),
          }}
          conversations={conversations.map((conversation) => ({ id: conversation.id, title: conversation.title }))}
          targets={targets}
          initialKind={typeof query.kind === "string" ? query.kind : undefined}
        />
      </PageBody>
    </PageLayout>
  );
}
