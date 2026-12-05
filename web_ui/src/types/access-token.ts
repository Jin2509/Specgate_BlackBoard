// Defines the personal access tokens a harness presents to the MCP server, as the backend lists them.
export type AccessTokenScope = "read" | "write";

/** Never carries the token itself: `prefix` is its first characters, enough to tell which one leaked. */
export interface AccessToken {
  id: string;
  name: string;
  prefix: string;
  scopes: AccessTokenScope[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
}

/** The create response: the only time the plaintext token is sent. */
export interface CreatedAccessToken extends AccessToken {
  token: string;
}
