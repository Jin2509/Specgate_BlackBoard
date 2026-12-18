"""Authentication and authorization helpers. Every check runs here on the backend (NFR-03), never in the UI."""

from collections.abc import AsyncIterator

from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import SessionLocal
from app.errors import ApiError
from app.ws import api_tokens
from app.ws import models as m
from app.ws import service as sv
from app.ws.security import SESSION_COOKIE, read_session

bearer = HTTPBearer(auto_error=False, description="Token từ /api/auth/dev-login, token sgt_ của MCP, hoặc cookie sg_session")


async def db() -> AsyncIterator[Session]:
    """A request's session. Async so FastAPI opens and closes it on the event loop: a sync generator is closed on a
    worker thread, and when every thread waits for a connection no session could be closed to free one."""
    with SessionLocal() as session:
        yield session


SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
SESSION_ONLY_PATHS = ("/me/tokens", "/me/key")


def _check_token_scope(request: Request, row: m.ApiToken) -> None:
    """A personal access token may read, and may write only when it was minted with the write scope. Token and key
    management stay with the signed-in person: otherwise a leaked read token could mint itself a write token."""
    path = request.url.path.removeprefix(settings.api_prefix)
    if any(path.startswith(p) for p in SESSION_ONLY_PATHS):
        raise ApiError(403, "Token cá nhân không quản lý được token hay API key. Đăng nhập trên web để làm việc đó.",
                       "TOKEN_SCOPE")
    if request.method not in SAFE_METHODS and not api_tokens.has_scope(row, "write"):
        raise ApiError(403, "Token này chỉ đọc. Tạo token có quyền ghi nếu muốn thay đổi dữ liệu.",
                       "TOKEN_SCOPE")


def current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    s: Session = Depends(db),
) -> m.User:
    # Two kinds of credential arrive as a Bearer token: a session token (the web app) and a personal access token
    # (flow §15, the MCP server). The sgt_ prefix tells them apart without trying one against the other. Only the
    # Authorization header is probed: a session cookie holding an sgt_ value is not a session (NFR-20).
    if creds and api_tokens.is_token(creds.credentials):
        row = api_tokens.find(s, creds.credentials)
        user = s.get(m.User, row.user_id) if row else None
        if not row or not user:
            raise ApiError(401, "Token không hợp lệ hoặc đã bị thu hồi.", "UNAUTHENTICATED")
        _check_token_scope(request, row)
        api_tokens.touch(s, row)
        request.state.api_token = row
        return user
    token = creds.credentials if creds else request.cookies.get(SESSION_COOKIE)
    user_id = read_session(token)
    # The read stays open into the endpoint: ending it here would cost a COMMIT and a new BEGIN, two round trips to a
    # remote database per request. ConcurrencyLimitMiddleware keeps in-flight requests below the pool size, so a
    # request holding its connection between threads can no longer starve the others.
    user = s.get(m.User, user_id) if user_id else None
    if not user:
        raise ApiError(401, "Bạn cần đăng nhập.", "UNAUTHENTICATED")
    return user


def session_user(request: Request, user: m.User = Depends(current_user)) -> m.User:
    """The person behind a web session. A personal access token is refused, so it can never be traded for a session
    token: the web app forwards its cookie as a Bearer header, which current_user accepts for MCP (NFR-20)."""
    if getattr(request.state, "api_token", None) is not None:
        raise ApiError(401, "Token cá nhân không dùng để đăng nhập web.", "UNAUTHENTICATED")
    return user


def not_found(what: str = "Không tìm thấy.") -> ApiError:
    return ApiError(404, what, "NOT_FOUND")


def forbidden(what: str) -> ApiError:
    return ApiError(403, what, "FORBIDDEN")


def membership(s: Session, workspace_id: str, user_id: str) -> m.Member | None:
    """Current members only: a member who left keeps the row (their name stays reserved) but loses access."""
    mem = sv.member_row(s, workspace_id, user_id)
    return mem if mem and not mem.left_at else None


def load_workspace_and_member(s: Session, workspace_id: str, user_id: str) -> None:
    """Fetch the workspace and the person's membership row in one query, so the checks that follow need none."""
    if sv.is_member_row_loaded(s, workspace_id, user_id):
        return
    row = s.execute(select(m.Workspace, m.Member)
                    .outerjoin(m.Member, and_(m.Member.workspace_id == m.Workspace.id, m.Member.user_id == user_id))
                    .where(m.Workspace.id == workspace_id)).first()
    if not row:
        return
    sv.keep_for_request(s, row[0])
    if row[1] is not None:
        sv.remember_members(s, [row[1]])


def shared_workspace(s: Session, workspace_id: str) -> m.Workspace:
    ws = s.get(m.Workspace, workspace_id)
    if not ws or ws.kind != "shared":
        raise not_found("Không tìm thấy workspace chung.")
    return ws


def require_member(s: Session, workspace_id: str, user: m.User) -> tuple[m.Workspace, m.Member]:
    """FR-39: a non-member gets 403 NOT_MEMBER; the UI then opens Explore with this workspace selected."""
    load_workspace_and_member(s, workspace_id, user.id)
    ws = shared_workspace(s, workspace_id)
    mem = membership(s, ws.id, user.id)
    if not mem:
        raise ApiError(403, "Bạn chưa là thành viên của workspace này.", "NOT_MEMBER")
    return ws, mem


def require_owner(s: Session, workspace_id: str, user: m.User, action: str = "thao tác này") -> m.Workspace:
    ws, mem = require_member(s, workspace_id, user)
    if mem.role != "owner":
        raise forbidden(f"Chỉ chủ workspace được {action}.")
    return ws


def owned_conversation(s: Session, conversation_id: str, user: m.User) -> m.Conversation:
    """NFR-04: another user's conversation answers 404, as if it did not exist."""
    conv = s.get(m.Conversation, conversation_id)
    if not conv or conv.owner_id != user.id:
        raise not_found("Không tìm thấy hội thoại.")
    return conv


def channel_of(s: Session, ws: m.Workspace, channel_id: str, reader_id: str | None = None) -> m.Channel:
    """Accepts the channel id or its name (the UI's URLs use /c/chung). With `reader_id`, that person's read
    position comes in the same query, for the read marker that usually follows."""
    # One query for both spellings; an id match wins over a channel that happens to be named like an id.
    query = select(m.Channel).where(m.Channel.workspace_id == ws.id,
                                    or_(m.Channel.id == channel_id, m.Channel.name == channel_id))
    if reader_id:
        query = query.add_columns(m.ChannelRead).outerjoin(
            m.ChannelRead, and_(m.ChannelRead.channel_id == m.Channel.id, m.ChannelRead.user_id == reader_id))
        matches = [(ch, read) for ch, read in s.execute(query)]
    else:
        matches = [(ch, None) for ch in s.scalars(query)]
    picked = next((x for x in matches if x[0].id == channel_id), matches[0] if matches else None)
    if not picked:
        raise not_found("Không tìm thấy kênh.")
    ch, read = picked
    if reader_id:
        sv.remember_channel_read(s, reader_id, ch.id, read)
    return ch
