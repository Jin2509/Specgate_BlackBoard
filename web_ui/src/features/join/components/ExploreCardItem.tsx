// Renders one shared workspace on the Explore page with the action that fits the viewer's join state.
import { Users } from "lucide-react";
import Link from "next/link";

import { ToneBadge } from "@/components/ToneBadge";
import { Button } from "@/components/ui/Button";
import { format, t } from "@/lib/i18n";
import type { ExploreCard, JoinRelation } from "@/types/join";
import { cn } from "@/utils/cn";
import { toSharedHomePath } from "@/utils/route-paths";

export function ExploreCardItem({
  workspace,
  isHighlighted,
  onAsk,
}: {
  workspace: ExploreCard;
  isHighlighted: boolean;
  /** Open the request dialog, to send a request or change the message of a pending one. */
  onAsk: () => void;
}) {
  return (
    <article
      aria-label={workspace.name}
      className={cn("flex w-full flex-col overflow-hidden rounded-lg bg-card", isHighlighted && "ring-2 ring-primary")}
    >
      <span className="h-14 w-full bg-input" />
      <span className="-mt-7 px-4">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl border-4 border-card bg-primary text-sm font-bold text-primary-foreground">
          {workspace.short}
        </span>
      </span>
      <div className="flex flex-1 flex-col gap-1 px-4 pt-2 pb-4">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-semibold text-sidebar-accent-foreground">{workspace.name}</h3>
          <RelationBadge relation={workspace.relation} />
        </div>
        <p className="line-clamp-2 text-[0.8125rem] leading-snug wrap-anywhere text-subtle">{workspace.brief}</p>
        <p className="mt-auto flex items-center gap-3 pt-2 text-xs text-subtle">
          <span className="inline-flex items-center gap-1">
            <Users className="size-3.5" /> {format(t.join.memberCount, { count: workspace.memberCount })}
          </span>
          <span>{format(t.join.ownerShort, { name: workspace.ownerName })}</span>
        </p>
        <div className="mt-3 flex gap-2">
          <CardActions workspace={workspace} onAsk={onAsk} />
        </div>
      </div>
    </article>
  );
}

function CardActions({ workspace, onAsk }: { workspace: ExploreCard; onAsk: () => void }) {
  if (workspace.relation === "member") {
    return (
      <Button asChild variant="secondary" className="flex-1">
        <Link href={toSharedHomePath(workspace.id)}>{t.join.openWorkspace}</Link>
      </Button>
    );
  }
  if (workspace.relation === "pending" && workspace.pendingRequestId) {
    return (
      <>
        <Button asChild variant="secondary" className="flex-1">
          <Link href={`/join/${workspace.pendingRequestId}`}>{t.join.viewRequest}</Link>
        </Button>
        <Button variant="ghost" onClick={onAsk}>
          {t.join.editMessage}
        </Button>
      </>
    );
  }
  return (
    <Button className="flex-1" onClick={onAsk} aria-label={format(t.join.joinNowLabel, { name: workspace.name })}>
      {t.join.joinNow}
    </Button>
  );
}

function RelationBadge({ relation }: { relation: JoinRelation }) {
  if (relation === "pending") return <ToneBadge tone="proposed">{t.join.relationPending}</ToneBadge>;
  if (relation === "member") return <ToneBadge tone="decided">{t.join.relationMember}</ToneBadge>;
  return null;
}
