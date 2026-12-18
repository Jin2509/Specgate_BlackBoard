"use client";
// Shows the discussion of an idea with one level of replies; authors edit, authors and the owner delete.
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";

import { ActorAvatar } from "@/components/ActorAvatar";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";
import type { CommentView } from "@/types/comment";
import type { Profile } from "@/types/profile";
import { cn } from "@/utils/cn";

import { CommentForm } from "./CommentForm";

type Outcome = Promise<{ ok: boolean; error?: string }>;

export interface ThreadActions {
  create: (text: string, parentId: number | null) => Outcome;
  update: (commentId: number, text: string) => Outcome;
  remove: (commentId: number) => Outcome;
}

const ACTION_CLASS_NAME =
  "rounded font-medium text-subtle hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function IdeaThread({
  comments,
  people,
  viewerId,
  isOwner,
  isOpen,
  actions,
  header,
  intro,
}: {
  comments: CommentView[];
  people: Profile[];
  viewerId: string;
  isOwner: boolean;
  /** Comments change only while the idea is in discussion. */
  isOpen: boolean;
  actions: ThreadActions;
  /** The idea itself, pinned above its discussion. */
  header?: ReactNode;
  /** Shown before the first comment and scrolls away with them. */
  intro?: ReactNode;
}) {
  const [replyTo, setReplyTo] = useState<number | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [isDeleting, startDeleting] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const roots = comments.filter((comment) => comment.parentId === null);
  const count = comments.filter((comment) => !comment.isDeleted).length;
  const newestId = Math.max(0, ...comments.map((comment) => comment.id));
  const seenId = useRef(0);

  // Opens at the latest talk, then follows every new comment, a reply included, wherever it lands.
  useEffect(() => {
    const list = listRef.current;
    if (list && seenId.current === 0) list.scrollTop = list.scrollHeight;
    else if (newestId > seenId.current) {
      list?.querySelector(`[data-comment-id="${newestId}"]`)?.scrollIntoView?.({ block: "nearest" });
    }
    seenId.current = newestId;
  }, [newestId]);

  function renderComment(comment: CommentView, isReply: boolean) {
    const author = people.find((person) => person.id === comment.authorId);
    const isAuthor = comment.authorId === viewerId;
    const canChange = isOpen && !comment.isDeleted;
    return (
      <div className="flex gap-2.5" data-comment-id={comment.id}>
        <ActorAvatar
          kind="human"
          size={isReply ? "xs" : "sm"}
          initial={comment.isDeleted ? "–" : (author?.initial ?? comment.authorName)}
          colorIndex={comment.isDeleted ? undefined : author?.color}
          className="mt-0.5 self-start"
        />
        <div className="min-w-0 flex-1">
          {comment.isDeleted ? (
            <p className="py-1 text-subtle italic">{t.comments.deleted}</p>
          ) : (
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold text-foreground">{comment.authorName}</span>
              <span className="text-xs text-subtle">
                {comment.atLabel}
                {comment.isEdited ? ` (${t.comments.edited})` : ""}
              </span>
            </p>
          )}
          {canChange && editing === comment.id ? (
            <div className="mt-1">
              <CommentForm
                placeholder={t.comments.writeComment}
                submitLabel={t.comments.saveEdit}
                initialText={comment.text}
                isAutoFocused
                onSubmit={(text) => actions.update(comment.id, text)}
                onDone={() => setEditing(null)}
                onCancel={() => setEditing(null)}
              />
            </div>
          ) : (
            <>
              {comment.isDeleted ? null : (
                <p className="leading-relaxed break-words whitespace-pre-line text-foreground">{comment.text}</p>
              )}
              <div className="mt-1 flex gap-3 text-xs empty:hidden">
                {isOpen && !isReply && !comment.isDeleted ? (
                  <button type="button" className={ACTION_CLASS_NAME} onClick={() => setReplyTo(comment.id)}>
                    {t.comments.reply}
                  </button>
                ) : null}
                {canChange && isAuthor ? (
                  <button type="button" className={ACTION_CLASS_NAME} onClick={() => setEditing(comment.id)}>
                    {t.comments.edit}
                  </button>
                ) : null}
                {canChange && (isAuthor || isOwner) ? (
                  <button
                    type="button"
                    className={cn(ACTION_CLASS_NAME, "hover:text-rejected")}
                    onClick={() => setDeleting(comment.id)}
                  >
                    {t.comments.delete}
                  </button>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col text-sm" aria-label={format(t.comments.threadTitle, { count })}>
      {header ? <div className="max-h-[35%] shrink-0 scrollbar-thin overflow-y-auto px-4 pt-4">{header}</div> : null}
      <div ref={listRef} className="grid min-h-0 flex-1 scrollbar-thin content-start gap-4 overflow-y-auto p-4">
        {intro}
        <h3 className="font-semibold text-muted-foreground">{format(t.comments.threadTitle, { count })}</h3>
        {roots.length === 0 ? <p className="text-subtle">{isOpen ? t.comments.empty : t.comments.noneClosed}</p> : null}
        <ul className="grid gap-5">
          {roots.map((root) => (
            <li key={root.id} className="grid gap-3">
              {renderComment(root, false)}
              <ul className="ml-4 grid gap-3 border-l-2 border-border pl-5 empty:hidden">
                {comments
                  .filter((reply) => reply.parentId === root.id)
                  .map((reply) => (
                    <li key={reply.id}>{renderComment(reply, true)}</li>
                  ))}
              </ul>
              {isOpen && replyTo === root.id && !root.isDeleted ? (
                <div className="ml-10">
                  <CommentForm
                    placeholder={t.comments.writeReply}
                    submitLabel={t.comments.send}
                    isAutoFocused
                    onSubmit={(text) => actions.create(text, root.id)}
                    onDone={() => setReplyTo(null)}
                    onCancel={() => setReplyTo(null)}
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-border p-3">
        {isOpen ? (
          <CommentForm
            isComposer
            placeholder={t.comments.writeComment}
            submitLabel={t.comments.send}
            onSubmit={(text) => actions.create(text, null)}
          />
        ) : (
          <p className="text-subtle">{t.comments.closed}</p>
        )}
      </div>

      <ConfirmDialog
        isOpen={deleting !== null}
        onOpenChange={(isShown) => {
          if (!isShown) setDeleting(null);
        }}
        title={t.comments.deleteTitle}
        description={t.comments.deleteDescription}
        confirmLabel={t.comments.delete}
        isPending={isDeleting}
        onConfirm={() => {
          if (deleting === null) return;
          startDeleting(async () => {
            const outcome = await actions.remove(deleting);
            if (!outcome.ok) showErrorToast(outcome.error ?? t.comments.deleteFailed);
            setDeleting(null);
          });
        }}
      />
    </section>
  );
}
