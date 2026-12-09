"use client";
// Asks for a token name, creates the access token and hands the one-time plaintext to the caller.
import { useActionState } from "react";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { useActionErrorToast } from "@/hooks/use-action-error-toast";
import { t } from "@/lib/i18n";

import { createAccessToken, type AccessTokenFormState } from "../api/access-token-actions";

const NAME_MAX_LENGTH = 60;

export interface CreatedTokenView {
  token: string;
  name: string;
}

export function AccessTokenForm({ onCreated }: { onCreated: (created: CreatedTokenView) => void }) {
  const [state, formAction, isPending] = useActionState<AccessTokenFormState, FormData>(async (previous, formData) => {
    const next = await createAccessToken(previous, formData);
    if (next.token) onCreated({ token: next.token, name: next.name ?? "" });
    return next;
  }, {});
  useActionErrorToast(state);

  return (
    <form action={formAction} className="grid gap-3">
      <div className="grid gap-1.5">
        <Label htmlFor="access-token-name" className="text-[0.8125rem] font-semibold text-muted-foreground">
          {t.accessTokens.nameLabel}
        </Label>
        <div className="flex flex-wrap gap-2">
          <Input
            id="access-token-name"
            name="name"
            required
            maxLength={NAME_MAX_LENGTH}
            autoComplete="off"
            autoFocus
            placeholder={t.accessTokens.namePlaceholder}
            aria-invalid={state.error ? true : undefined}
            className="min-w-56 flex-1"
          />
          <Button type="submit" disabled={isPending}>
            {isPending ? t.accessTokens.creating : t.accessTokens.create}
          </Button>
        </div>
        <p className="text-xs leading-relaxed text-subtle">
          {t.mcpGuide.tokenNameHint} {t.accessTokens.readOnlyNote}
        </p>
      </div>
    </form>
  );
}
