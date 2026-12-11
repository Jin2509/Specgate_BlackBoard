"use client";
// Renders the idea board page: four status columns, notes, the add dialog and the decision dialog.
import { FileText, KanbanSquare, PenLine, Plus } from "lucide-react";
import Link from "next/link";
import { useState, useTransition, type ReactNode } from "react";

import { PageBody } from "@/components/PageBody";
import { PageHeader } from "@/components/PageHeader";
import { PageLayout } from "@/components/PageLayout";
import { Button } from "@/components/ui/Button";
import { TaskCreateDialog } from "@/features/tasks";
import { useQueryParam } from "@/hooks/use-query-param";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { BoardCard, Decision } from "@/types/board";
import type { TeamMember } from "@/types/workspace";
import { IDEA_COLUMNS } from "@/utils/status-meta";

import { AddItemDialog } from "./AddItemDialog";
import { BoardColumn } from "./BoardColumn";
import { BoardFooter } from "./BoardFooter";
import { DecideDialog } from "./DecideDialog";
import { DecisionComposeDialog } from "./DecisionComposeDialog";
import { createIdeaComment, updateIdeaDecision, updateIdeaToDiscussing } from "../api/board-actions";

/** Only the owner decides, rejects or moves ideas, and turns a decided idea into tasks. */
export function BoardView({
  workspaceId,
  cards,
  isOwner,
  members,
  viewerId,
  guide,
}: {
  workspaceId: string;
  cards: BoardCard[];
  isOwner: boolean;
  members: TeamMember[];
  viewerId: string;
  /** The mascot's tip for this page, rendered on the server. */
  guide?: ReactNode;
}) {
  const decideFlag = useQueryParam("decide");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isFlagDismissed, setIsFlagDismissed] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [ideaForTask, setIdeaForTask] = useState<BoardCard | null>(null);
  const [isWritingDecision, setIsWritingDecision] = useState(false);
  const [, startTransition] = useTransition();
  const openId = selectedId ?? (isFlagDismissed ? null : decideFlag);
  const openCard = isOwner ? cards.find((card) => card.id === openId) : undefined;
  const tasksHref = `/w/${workspaceId}/tasks`;
  const ideas = cards.filter((card) => card.kind === "idea");
  const notes = cards.filter((card) => card.kind === "note");

  function runUpdate(update: () => Promise<{ ok: boolean; error?: string }>) {
    startTransition(async () => {
      const outcome = await update();
      if (!outcome.ok) showErrorToast(outcome.error ?? "");
    });
  }

  return (
    <PageLayout>
      <PageHeader
        icon={<KanbanSquare />}
        title={t.board.pageTitle}
        meta={format(t.board.pageMeta, { ideas: ideas.length, notes: notes.length })}
        actions={
          <>
            {isOwner ? (
              <Button variant="secondary" size="sm" onClick={() => setIsWritingDecision(true)}>
                <PenLine /> <span className="@max-2xl/header:sr-only">{t.board.writeDecision}</span>
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => setIsAdding(true)}>
              <Plus /> <span className="@max-2xl/header:sr-only">{t.board.addIdea}</span>
            </Button>
            <Button size="sm" asChild>
              <Link href={`/w/${workspaceId}/brief`}>
                <FileText /> <span className="@max-2xl/header:sr-only">{t.board.briefLink}</span>
              </Link>
            </Button>
          </>
        }
      />

      <PageBody className="flex flex-col gap-6">
        {guide}
        <div className="grid content-start gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4">
          {IDEA_COLUMNS.map((status) => (
            <BoardColumn
              key={status}
              status={status}
              cards={ideas.filter((card) => card.status === status)}
              tasksHref={tasksHref}
              onSelect={isOwner ? setSelectedId : undefined}
              onCreateTask={isOwner ? setIdeaForTask : undefined}
              onCreateComment={(number, text) => createIdeaComment(workspaceId, number, text)}
            />
          ))}
        </div>
        <BoardFooter notes={notes} />
      </PageBody>

      {isWritingDecision ? (
        <DecisionComposeDialog workspaceId={workspaceId} sources={[]} onOpenChange={(isOpen) => setIsWritingDecision(isOpen)} />
      ) : null}

      {ideaForTask ? (
        <TaskCreateDialog
          workspaceId={workspaceId}
          members={members}
          viewerId={viewerId}
          parentNumber={null}
          idea={{ number: ideaForTask.number, body: ideaForTask.body }}
          onOpenChange={(isOpen) => {
            if (!isOpen) setIdeaForTask(null);
          }}
        />
      ) : null}

      <AddItemDialog workspaceId={workspaceId} isOpen={isAdding} onOpenChange={setIsAdding} onAdd={() => setIsAdding(false)} />

      <DecideDialog
        key={openCard?.id}
        card={openCard}
        isOpen={Boolean(openCard)}
        onOpenChange={(isOpen) => {
          if (isOpen) return;
          setSelectedId(null);
          setIsFlagDismissed(true);
        }}
        onDiscuss={
          isOwner && openCard?.status === "proposed"
            ? () => runUpdate(() => updateIdeaToDiscussing(workspaceId, openCard.number))
            : undefined
        }
        onConfirm={(decision: Decision, reason: string) => {
          if (!openCard) return;
          runUpdate(() => updateIdeaDecision({ workspaceId, number: openCard.number, decision, reason }));
        }}
      />
    </PageLayout>
  );
}
