"use client";
// Lets the owner add a task, a subtask or a task for a decided idea, with a deadline and optional smaller tasks.
import { LoaderCircle, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";

import { FormAlert } from "@/components/FormAlert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { format, t } from "@/lib/i18n";
import type { TeamMember } from "@/types/workspace";

import { TaskFieldLabel } from "./TaskFieldLabel";
import { createTask } from "../api/task-actions";
import { NOBODY, toAssigneeOptions } from "../utils/assignee-options";
import { fromLocalInputValue } from "../utils/deadline";

const BODY_MAX_LENGTH = 200;
const FIELD_CLASS = "h-11 text-base";
const ACTION_CLASS = "h-10 px-4 text-[0.9375rem]";

interface SubtaskDraft {
  body: string;
  dueInput: string;
}

export interface TaskCreateDialogProps {
  workspaceId: string;
  members: TeamMember[];
  viewerId: string;
  /** The larger task the new one breaks down; null adds a top-level task. */
  parentNumber: number | null;
  /** The decided idea the new task carries out; its words fill in the task name. */
  idea?: { number: number; body: string } | null;
  onOpenChange: (isOpen: boolean) => void;
}

export function TaskCreateDialog(props: TaskCreateDialogProps) {
  return (
    <Dialog open onOpenChange={props.onOpenChange}>
      <DialogContent className="max-h-[90dvh] gap-6 overflow-y-auto p-6 text-base sm:max-w-2xl sm:p-7">
        <TaskCreateForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function toTitle(parentNumber: number | null, idea: TaskCreateDialogProps["idea"]): string {
  if (idea) return format(t.tasks.createFromIdeaTitle, { number: idea.number });
  if (parentNumber === null) return t.tasks.createTitle;
  return format(t.tasks.createChildTitle, { number: parentNumber });
}

function TaskCreateForm({ workspaceId, members, viewerId, parentNumber, idea, onOpenChange }: TaskCreateDialogProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [body, setBody] = useState(idea ? idea.body.slice(0, BODY_MAX_LENGTH) : "");
  const [assigneeId, setAssigneeId] = useState(NOBODY);
  const [dueInput, setDueInput] = useState("");
  const [subtasks, setSubtasks] = useState<SubtaskDraft[]>([]);
  const [isPending, startTransition] = useTransition();
  const title = toTitle(parentNumber, idea);

  function handleSubmit() {
    if (!body.trim() || isPending) return;
    startTransition(async () => {
      setErrorMessage(null);
      const outcome = await createTask({
        workspaceId,
        body: body.trim(),
        assigneeId,
        parentNumber,
        dueAt: fromLocalInputValue(dueInput),
        ideaNumber: idea?.number ?? null,
        subtasks: subtasks
          .filter((subtask) => subtask.body.trim())
          .map((subtask) => ({ body: subtask.body.trim(), dueAt: fromLocalInputValue(subtask.dueInput) })),
      });
      if (!outcome.ok) return setErrorMessage(outcome.error);
      onOpenChange(false);
    });
  }

  function updateSubtask(index: number, change: Partial<SubtaskDraft>) {
    setSubtasks((current) =>
      current.map((subtask, subtaskIndex) => (subtaskIndex === index ? { ...subtask, ...change } : subtask)),
    );
  }

  return (
    <>
      <DialogHeader className="gap-2 pr-8">
        <DialogTitle className="text-xl font-semibold">{title}</DialogTitle>
        <DialogDescription className="text-[0.9375rem] leading-relaxed">
          {idea ? t.tasks.createFromIdeaDescription : t.tasks.createDescription}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-2">
        <TaskFieldLabel htmlFor="task-create-body" count={{ length: body.length, max: BODY_MAX_LENGTH }}>
          {t.tasks.bodyLabel}
        </TaskFieldLabel>
        <Input
          id="task-create-body"
          autoFocus
          value={body}
          maxLength={BODY_MAX_LENGTH}
          onChange={(event) => setBody(event.target.value)}
          placeholder={t.tasks.bodyPlaceholder}
          className={FIELD_CLASS}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="grid gap-2">
          <TaskFieldLabel htmlFor="task-create-assignee">{t.tasks.assigneeLabel}</TaskFieldLabel>
          <Select
            id="task-create-assignee"
            size="lg"
            value={assigneeId}
            onValueChange={setAssigneeId}
            options={toAssigneeOptions(members, viewerId)}
            className={FIELD_CLASS}
          />
        </div>
        <div className="grid gap-2">
          <TaskFieldLabel htmlFor="task-create-due" isOptional>
            {t.tasks.dueTitle}
          </TaskFieldLabel>
          <Input
            id="task-create-due"
            type="datetime-local"
            value={dueInput}
            onChange={(event) => setDueInput(event.target.value)}
            className={FIELD_CLASS}
          />
        </div>
      </div>

      <section aria-labelledby="task-create-subtasks" className="grid gap-3 rounded-xl border border-border bg-muted/30 p-4">
        <div className="grid gap-1">
          <div className="flex items-baseline justify-between gap-3">
            <h3 id="task-create-subtasks" className="text-base font-semibold text-foreground">
              {t.tasks.subtasksTitle}
            </h3>
            <span className="text-sm text-subtle">{t.tasks.optional}</span>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">{t.tasks.subtasksHint}</p>
        </div>
        {subtasks.length > 0 ? (
          <ol className="grid gap-3">
            {subtasks.map((subtask, index) => (
              <li key={index} className="grid gap-3 rounded-lg border border-border bg-card p-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground"
                  >
                    {index + 1}
                  </span>
                  <Input
                    autoFocus
                    aria-label={format(t.tasks.subtaskLabel, { index: index + 1 })}
                    value={subtask.body}
                    maxLength={BODY_MAX_LENGTH}
                    placeholder={t.tasks.subtaskPlaceholder}
                    onChange={(event) => updateSubtask(index, { body: event.target.value })}
                    className={FIELD_CLASS}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={format(t.tasks.removeSubtask, { index: index + 1 })}
                    title={format(t.tasks.removeSubtask, { index: index + 1 })}
                    onClick={() => setSubtasks((current) => current.filter((_, subtaskIndex) => subtaskIndex !== index))}
                  >
                    <X />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-3 pl-10">
                  <span aria-hidden className="text-sm font-medium text-muted-foreground">
                    {t.tasks.subtaskDueShort}
                  </span>
                  <Input
                    type="datetime-local"
                    aria-label={format(t.tasks.subtaskDueLabel, { index: index + 1 })}
                    value={subtask.dueInput}
                    onChange={(event) => updateSubtask(index, { dueInput: event.target.value })}
                    className="h-10 max-w-64 text-[0.9375rem]"
                  />
                </div>
              </li>
            ))}
          </ol>
        ) : null}
        <Button
          variant="outline"
          className="h-11 justify-center border-dashed text-[0.9375rem]"
          onClick={() => setSubtasks((current) => [...current, { body: "", dueInput }])}
        >
          <Plus /> {t.tasks.addSubtask}
        </Button>
      </section>

      <FormAlert message={errorMessage} />
      <DialogFooter>
        <Button variant="ghost" className={ACTION_CLASS} onClick={() => onOpenChange(false)}>
          {t.common.cancel}
        </Button>
        <Button className={ACTION_CLASS} disabled={isPending || !body.trim()} onClick={handleSubmit}>
          {isPending ? <LoaderCircle className="animate-spin" /> : null} {t.tasks.createSubmit}
        </Button>
      </DialogFooter>
    </>
  );
}
