"use client";
// Lists the user's access tokens by name and prefix, revokes one, and clears out the revoked ones, each after a confirmation.
import { useState, useTransition } from "react";

import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/Button";
import { format, t } from "@/lib/i18n";
import { showErrorToast } from "@/stores/toast-store";

import { deleteRevokedAccessTokens, revokeAccessToken } from "../api/access-token-actions";
import type { AccessTokenRow } from "../utils/access-token-row";

function toUsageLabel(row: AccessTokenRow): string {
  if (row.isRevoked) return format(t.accessTokens.revokedAt, { time: row.revokedLabel });
  return row.lastUsedLabel ? format(t.accessTokens.lastUsedAt, { time: row.lastUsedLabel }) : t.accessTokens.neverUsed;
}

export function AccessTokenList({ rows }: { rows: AccessTokenRow[] }) {
  const [pendingRevoke, setPendingRevoke] = useState<AccessTokenRow | null>(null);
  const [isDeleteRevokedOpen, setIsDeleteRevokedOpen] = useState(false);
  const [isRevoking, startTransition] = useTransition();
  const [isDeletingRevoked, startDeleteTransition] = useTransition();
  const revokedCount = rows.filter((row) => row.isRevoked).length;

  if (rows.length === 0) {
    return <p className="rounded-lg border border-dashed border-border px-4 py-6 text-sm text-subtle">{t.accessTokens.empty}</p>;
  }

  return (
    <>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card" aria-label={t.accessTokens.listLabel}>
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"
            data-revoked={row.isRevoked || undefined}
          >
            <div className="min-w-0 flex-1 leading-tight">
              <p
                className={row.isRevoked ? "text-sm font-medium text-subtle line-through" : "text-sm font-medium text-foreground"}
              >
                {row.name}
              </p>
              <p className="truncate text-xs text-subtle">
                <span className="font-mono">{row.prefix}…</span>
                {` · ${format(t.accessTokens.createdAt, { time: row.createdLabel })} · ${toUsageLabel(row)}`}
              </p>
            </div>
            {row.isRevoked ? (
              <span className="text-xs text-subtle">{t.accessTokens.revoked}</span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPendingRevoke(row)}
                className="text-subtle hover:text-destructive"
              >
                {t.accessTokens.revoke}
              </Button>
            )}
          </li>
        ))}
      </ul>

      {revokedCount > 0 ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-subtle">{t.accessTokens.deleteRevokedHint}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsDeleteRevokedOpen(true)}
            className="text-subtle hover:text-destructive"
          >
            {format(t.accessTokens.deleteRevoked, { count: revokedCount })}
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={pendingRevoke !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPendingRevoke(null);
        }}
        title={format(t.accessTokens.revokeTitle, { name: pendingRevoke?.name ?? "" })}
        description={t.accessTokens.revokeBody}
        confirmLabel={t.accessTokens.revoke}
        isPending={isRevoking}
        onConfirm={() =>
          startTransition(async () => {
            if (!pendingRevoke) return;
            const outcome = await revokeAccessToken(pendingRevoke.id);
            if (outcome.error) showErrorToast(outcome.error);
            setPendingRevoke(null);
          })
        }
      />

      <ConfirmDialog
        isOpen={isDeleteRevokedOpen}
        onOpenChange={setIsDeleteRevokedOpen}
        title={format(t.accessTokens.deleteRevokedTitle, { count: revokedCount })}
        description={t.accessTokens.deleteRevokedBody}
        confirmLabel={t.accessTokens.deleteRevokedConfirm}
        isPending={isDeletingRevoked}
        onConfirm={() =>
          startDeleteTransition(async () => {
            const outcome = await deleteRevokedAccessTokens();
            if (outcome.error) showErrorToast(outcome.error);
            setIsDeleteRevokedOpen(false);
          })
        }
      />
    </>
  );
}
