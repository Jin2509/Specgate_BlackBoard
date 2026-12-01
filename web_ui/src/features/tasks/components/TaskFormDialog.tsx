"use client";
// Lets the owner edit a task's description and deadline and choose who does it, themself included.
import { LoaderCircle } from "lucide-react";
import { useState, useTransition } from "react";

import { FormAlert } from "@/components/FormAlert";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select, type SelectOption } from "@/components/ui/Select";
import { format, t } from "@/lib/i18n";
import type { Task } from "@/types/task";
import type { TeamMember } from "@/types/workspace";

import { TaskFieldLabel } from "./TaskFieldLabel";
import { updateTask } from "../api/task-actions";
import { fromLocalInputValue, toLocalInputValue } from "../utils/deadline";

const BODY_MAX_LENGTH = 200;
const NOBODY = "";
const FIELD_CLASS = "h-11 text-base";
const ACTION_CLASS = "h-10 px-4 text-[0.9375rem]";

export function TaskFormDialog({
  workspaceId,
  members,
  viewerId,
  task,
  isOpen,
  onOpenChange,
  onSave,
}: {
  workspaceId: string;
  members: TeamMember[];
  viewerId: string;
  task: Task;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSave: () => void;
}) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [body, setBody] = useState(task.body);
  const [assigneeId, setAssigneeId] = useState(task.assignee?.id ?? NOBODY);
  const initialDueInput = toLocalInputValue(task.dueAt);
  const [dueInput, setDueInput] = useState(initialDueInput);
  const [isPending, startTransition] = useTransition();
  const assigneeOptions: Array<SelectOption> = [
    ...members.map((member) => ({
      value: member.user.id,
      label:
        member.user.id === viewerId ? format(t.tasks.assigneeMe, { name: member.user.displayName }) : member.user.displayName,
    })),
    { value: NOBODY, label: t.tasks.unassigned },
  ];

  function handleSubmit() {
    startTransition(async () => {
      setErrorMessage(null);
      const outcome = await updateTask({
        workspaceId,
        number: task.number,
        body,
        assigneeId,
        // Sent only when changed, so a task already past its deadline can still be renamed.
        ...(dueInput === initialDueInput ? {} : { dueAt: fromLocalInputValue(dueInput) }),
      });
      if (!outcome.ok) return setErrorMessage(outcome.error);
      onSave();
    });
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] gap-6 overflow-y-auto p-6 text-base sm:max-w-xl sm:p-7">
        <DialogHeader className="gap-2 pr-8">
          <DialogTitle className="text-xl font-semibold">{format(t.tasks.editTitle, { number: task.number })}</DialogTitle>
          <DialogDescription className="text-[0.9375rem] leading-relaxed">{t.tasks.editDescription}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <TaskFieldLabel htmlFor="task-body" count={{ length: body.length, max: BODY_MAX_LENGTH }}>
            {t.tasks.bodyLabel}
          </TaskFieldLabel>
          <Input
            id="task-body"
            value={body}
            maxLength={BODY_MAX_LENGTH}
            onChange={(event) => setBody(event.target.value)}
            placeholder={t.tasks.bodyPlaceholder}
            className={FIELD_CLASS}
          />
        </div>
        <div className="grid gap-2">
          <TaskFieldLabel htmlFor="task-assignee">{t.tasks.assigneeLabel}</TaskFieldLabel>
          <Select
            id="task-assignee"
            size="lg"
            value={assigneeId}
            onValueChange={setAssigneeId}
            options={assigneeOptions}
            className={FIELD_CLASS}
          />
        </div>
        <div className="grid gap-2">
          <TaskFieldLabel htmlFor="task-due" isOptional>
            {t.tasks.dueTitle}
          </TaskFieldLabel>
          <div className="flex items-center gap-3">
            <Input
              id="task-due"
              type="datetime-local"
              value={dueInput}
              onChange={(event) => setDueInput(event.target.value)}
              className={FIELD_CLASS}
            />
            {dueInput ? (
              <Button variant="outline" className="h-11 px-4 text-[0.9375rem]" onClick={() => setDueInput("")}>
                {t.tasks.dueClear}
              </Button>
            ) : null}
          </div>
        </div>
        <FormAlert message={errorMessage} />
        <DialogFooter>
          <Button variant="ghost" className={ACTION_CLASS} onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button className={ACTION_CLASS} disabled={isPending || !body.trim()} onClick={handleSubmit}>
            {isPending ? <LoaderCircle className="animate-spin" /> : null} {t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
