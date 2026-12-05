"use client";
// Creates an access token and shows its plaintext once, with a copy button and a warning that it will not be shown again.
import { CircleCheck, LoaderCircle, Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { CopyButton } from "@/components/CopyButton";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { useActionErrorToast } from "@/hooks/use-action-error-toast";
import { format, t } from "@/lib/i18n";

import { createAccessToken, type AccessTokenFormState } from "../api/access-token-actions";

const NAME_MAX_LENGTH = 60;

export function AccessTokenForm() {
  const [state, formAction, isPending] = useActionState<AccessTokenFormState, FormData>(createAccessToken, {});
  useActionErrorToast(state);
  const [dismissedToken, setDismissedToken] = useState<string | null>(null);
  const shownToken = state.token && state.token !== dismissedToken ? state.token : null;

  if (shownToken) {
    return (
      <div role="status" className="grid gap-3 rounded-lg border border-decided-line bg-decided-soft p-4">
        <p className="flex items-start gap-2 text-sm font-medium text-foreground">
          <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-decided" />
          {format(t.accessTokens.created, { name: state.name ?? "" })}
        </p>
        <div className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
          <code className="min-w-0 flex-1 font-mono text-sm break-all text-foreground" data-testid="access-token-value">
            {shownToken}
          </code>
          <CopyButton text={shownToken} />
        </div>
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">{t.accessTokens.shownOnce}</p>
        <div>
          <Button variant="secondary" size="sm" onClick={() => setDismissedToken(shownToken)}>
            {t.accessTokens.savedIt}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="grid gap-3 rounded-lg border border-border bg-card p-4">
      <div className="grid gap-1.5">
        <Label htmlFor="access-token-name" className="text-[0.8125rem] font-semibold text-muted-foreground">
          {t.accessTokens.nameLabel}
        </Label>
        <Input
          id="access-token-name"
          name="name"
          required
          maxLength={NAME_MAX_LENGTH}
          autoComplete="off"
          placeholder={t.accessTokens.namePlaceholder}
          aria-invalid={state.error ? true : undefined}
        />
        <p className="text-xs text-subtle">{t.accessTokens.readOnlyNote}</p>
      </div>
      <div>
        <Button type="submit" size="sm" disabled={isPending}>
          {isPending ? <LoaderCircle className="animate-spin" /> : <Plus />}
          {t.accessTokens.create}
        </Button>
      </div>
    </form>
  );
}
