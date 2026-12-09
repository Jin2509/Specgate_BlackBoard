# Issues, hashes and checks the personal access tokens that the MCP server presents as a Bearer token.
import hashlib
import secrets
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import models as m

TOKEN_PREFIX = "sgt_"
# 32 random bytes in URL-safe base64: 43 characters, no padding, safe to paste into a config file.
TOKEN_BYTES = 32
PREFIX_CHARS = 12
SCOPES = {"read", "read,write"}
# last_used_at is written at most this often per token, so a busy harness does not turn one row into a hot spot.
LAST_USED_INTERVAL_SECONDS = 60


def hash_token(token: str) -> str:
    """The stored fingerprint of a token."""
    return hashlib.sha256(token.encode()).hexdigest()


def is_token(text: str | None) -> bool:
    """True for a personal access token, false for a session token (both arrive as `Authorization: Bearer`)."""
    return bool(text) and text.startswith(TOKEN_PREFIX)


def issue(session: Session, user_id: str, name: str, scopes: str = "read") -> tuple[m.ApiToken, str]:
    """Create a token and return it once. The plaintext is not stored anywhere, so this is the only chance to read it."""
    if scopes not in SCOPES:
        raise ValueError(f"unknown scopes: {scopes}")
    token = TOKEN_PREFIX + secrets.token_urlsafe(TOKEN_BYTES)
    row = m.ApiToken(user_id=user_id, name=name.strip()[:60], token_hash=hash_token(token),
                     prefix=token[:PREFIX_CHARS], scopes=scopes)
    session.add(row)
    session.commit()
    return row, token


def find(session: Session, token: str) -> m.ApiToken | None:
    """The live token row for a presented token: missing, revoked and expired all answer None."""
    row = session.scalar(select(m.ApiToken).where(m.ApiToken.token_hash == hash_token(token)))
    if not row or row.revoked_at is not None:
        return None
    # SQLite returns naive datetimes; compare in UTC so an expiry set in a test is read the same way.
    if row.expires_at is not None and _aware(row.expires_at) <= m.now():
        return None
    return row


def touch(session: Session, row: m.ApiToken, now: datetime | None = None) -> bool:
    """Record that the token was used, at most once per LAST_USED_INTERVAL_SECONDS. Returns True when written."""
    now = now or m.now()
    if row.last_used_at and (now - _aware(row.last_used_at)).total_seconds() < LAST_USED_INTERVAL_SECONDS:
        return False
    row.last_used_at = now
    session.commit()
    return True


def revoke(session: Session, row: m.ApiToken) -> None:
    """Cut the token off now. The row stays so the owner keeps the history of what they created."""
    if row.revoked_at is None:
        row.revoked_at = m.now()
        session.commit()


def delete_revoked(session: Session, user_id: str) -> int:
    """Drop the owner's revoked tokens for good, so the list keeps only tokens that still work. Returns the count."""
    rows = session.scalars(select(m.ApiToken).where(m.ApiToken.user_id == user_id,
                                                    m.ApiToken.revoked_at.is_not(None))).all()
    for row in rows:
        session.delete(row)
    session.commit()
    return len(rows)


def has_scope(row: m.ApiToken, scope: str) -> bool:
    """True when the token carries that scope. Checked on every request that is not a plain read."""
    return scope in (row.scopes or "").split(",")


def out(row: m.ApiToken) -> dict:
    """The public shape of a token: never the token, never the hash."""
    return {"id": row.id, "name": row.name, "prefix": row.prefix, "scopes": (row.scopes or "").split(","),
            "createdAt": _iso(row.created_at), "lastUsedAt": _iso(row.last_used_at),
            "expiresAt": _iso(row.expires_at), "revokedAt": _iso(row.revoked_at)}


def _aware(value: datetime | None) -> datetime:
    """SQLite hands back naive datetimes; every stored value is UTC."""
    if value is None:
        return m.now()
    return value if value.tzinfo else value.replace(tzinfo=m.now().tzinfo)


def _iso(value: datetime | None) -> str | None:
    return _aware(value).isoformat() if value else None
