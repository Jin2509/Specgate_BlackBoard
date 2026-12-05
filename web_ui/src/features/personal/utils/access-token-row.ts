// Shapes the backend's access tokens into list rows with their dates already formatted.
import type { AccessToken } from "@/types/access-token";

export interface AccessTokenRow {
  id: string;
  name: string;
  prefix: string;
  isRevoked: boolean;
  createdLabel: string;
  lastUsedLabel: string;
  revokedLabel: string;
}

/** Live tokens first, newest first within each group, so a revoked one never hides a token still in use. */
export function toAccessTokenRows(tokens: AccessToken[], formatDate: (iso: string | null) => string): AccessTokenRow[] {
  const ordered = [...tokens].sort(
    (left, right) =>
      Number(left.revokedAt !== null) - Number(right.revokedAt !== null) || right.createdAt.localeCompare(left.createdAt),
  );
  return ordered.map((token) => ({
    id: token.id,
    name: token.name,
    prefix: token.prefix,
    isRevoked: token.revokedAt !== null,
    createdLabel: formatDate(token.createdAt),
    lastUsedLabel: formatDate(token.lastUsedAt),
    revokedLabel: formatDate(token.revokedAt),
  }));
}
