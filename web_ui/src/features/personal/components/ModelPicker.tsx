"use client";
// Picks the model among those the provider returned, from the chat composer; a change is saved at once.
import { useState, useTransition } from "react";

import { Select } from "@/components/ui/Select";
import { t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";

import { updateModel } from "../api/key-actions";

export function ModelPicker({ models, value, isDisabled }: { models: string[]; value: string; isDisabled?: boolean }) {
  const [model, setModel] = useState(value);
  const [isPending, startTransition] = useTransition();

  function handleChange(nextModel: string) {
    setModel(nextModel);
    startTransition(async () => {
      const outcome = await updateModel(nextModel);
      if (outcome.error) {
        setModel(value);
        return showErrorToast(outcome.error);
      }
    });
  }

  return (
    <Select
      aria-label={t.personal.model}
      size="md"
      value={model}
      onValueChange={handleChange}
      isDisabled={isPending || isDisabled}
      className="max-w-56 shrink font-mono"
      options={models.map((option) => ({ value: option, label: option }))}
    />
  );
}
