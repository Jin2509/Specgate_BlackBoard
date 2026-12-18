"use client";
// Renders the idea board page: three status columns, notes, the idea post and the add and decision dialogs.
import { FileText, KanbanSquare, PenLine, Plus } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { PageBody } from "@/components/PageBody";
import { PageHeader } from "@/components/PageHeader";
import { PageLayout } from "@/components/PageLayout";
import { Button } from "@/components/ui/Button";
import { TaskCreateDialog } from "@/features/tasks";
import { useQueryParam } from "@/hooks/use-query-param";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { BoardCard, IdeaStatus } from "@/types/board";
import type { TeamMember } from "@/types/workspace";
import { IDEA_COLUMNS } from "@/utils/status-meta";

import { AddItemDialog } from "./AddItemDialog";
import { BoardColumn } from "./BoardColumn";
import { BoardFooter } from "./BoardFooter";
import { DecisionComposeDialog } from "./DecisionComposeDialog";
import { IdeaPostDialog } from "./IdeaPostDialog";
import { MoveIdeaDialog } from "./MoveIdeaDialog";

/** Every member opens an idea; only the owner decides, rejects or reopens it and turns it into tasks. */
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
  const ideaFlag = useQueryParam("idea");
  const decideFlag = useQueryParam("decide");
  /** Undefined follows the link the page was opened with; null means the viewer closed the post. */
  const [openNumber, setOpenNumber] = useState<number | null | undefined>(undefined);
  const [isAdding, setIsAdding] = useState(false);
  const [ideaForTask, setIdeaForTask] = useState<BoardCard | null>(null);
  const [isWritingDecision, setIsWritingDecision] = useState(false);
  const [move, setMove] = useState<{ number: number; target: IdeaStatus } | null>(null);
  const tasksHref = `/w/${workspaceId}/tasks`;
  const ideas = cards.filter((card) => card.kind === "idea");
  const notes = cards.filter((card) => card.kind === "note");
  const openCard = ideas.find((card) =>
    openNumber === undefined ? String(card.number) === ideaFlag || card.id === decideFlag : card.number === openNumber,
  );

  const movingCard = move ? ideas.find((card) => card.number === move.number) : undefined;

  function dropIdea(number: number, target: IdeaStatus) {
    const card = ideas.find((idea) => idea.number === number);
    if (!card || card.status === target) return;
    const unfinished = card.tasks?.filter((task) => task.status !== "done") ?? [];
    if (unfinished.length > 0) {
      return showErrorToast(format(t.board.reopenBlocked, { tasks: unfinished.map((task) => `#${task.number}`).join(", ") }));
    }
    setMove({ number, target });
  }

  /** Keeps the address shareable without a navigation, so the open post has its own link. */
  function selectIdea(number: number | null) {
    setOpenNumber(number);
    const url = new URL(window.location.href);
    url.searchParams.delete("decide");
    if (number === null) url.searchParams.delete("idea");
    else url.searchParams.set("idea", String(number));
    window.history.replaceState(null, "", url);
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
        <div className="grid content-start gap-4 @3xl:grid-cols-3">
          {IDEA_COLUMNS.map((status) => (
            <BoardColumn
              key={status}
              status={status}
              cards={ideas.filter((card) => card.status === status)}
              tasksHref={tasksHref}
              isOwner={isOwner}
              onSelect={selectIdea}
              onCreateTask={isOwner ? setIdeaForTask : undefined}
              onDropIdea={isOwner ? (number) => dropIdea(number, status) : undefined}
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

      {move && movingCard ? (
        <MoveIdeaDialog workspaceId={workspaceId} card={movingCard} target={move.target} onClose={() => setMove(null)} />
      ) : null}

      {openCard ? (
        <IdeaPostDialog
          key={openCard.id}
          workspaceId={workspaceId}
          card={openCard}
          isOwner={isOwner}
          viewerId={viewerId}
          people={members.map((member) => member.user)}
          onClose={() => selectIdea(null)}
        />
      ) : null}
    </PageLayout>
  );
}
