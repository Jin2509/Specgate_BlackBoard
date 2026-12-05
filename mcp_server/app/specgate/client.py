# Calls the SpecGate backend with the caller's own token and turns its error body into a readable tool error.
import json
import re
from typing import Any
from urllib.parse import quote

import httpx
from mcp.server.mcpserver.exceptions import ToolError

from app.config import settings

# Ids are opaque: letters, digits, underscore and hyphen. Nothing else reaches a URL path.
ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
TOKEN_PREFIX = "sgt_"


class BackendError(ToolError):
    """A backend refusal, carrying the same code the web app would show."""

    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(f"{code}: {message}")
        self.status = status
        self.code = code


def bearer(ctx) -> str:
    """The caller's token, forwarded verbatim. Every tool goes through here, so no call can lose it."""
    for name, value in (ctx.headers or {}).items():
        if name.lower() == "authorization" and value.lower().startswith("bearer "):
            token = value[7:].strip()
            if token:
                return token
    raise BackendError(
        401,
        "UNAUTHENTICATED",
        "Thiếu token. Tạo token trong SpecGate rồi khai vào phần cấu hình MCP của harness.",
    )


def personal_token(ctx) -> str:
    """The caller's personal access token. A web session token is a different credential and is refused here, so a
    harness cannot borrow a browser session (NFR-20, TF-16)."""
    token = bearer(ctx)
    if not token.startswith(TOKEN_PREFIX):
        raise BackendError(
            401,
            "UNAUTHENTICATED",
            "Cần token cá nhân bắt đầu bằng sgt_. Mở SpecGate, vào mục Token truy cập để tạo.",
        )
    return token


def segment(value: str, label: str) -> str:
    """One path segment, checked and percent-encoded. Ids from a harness are not trusted to stay inside the path:
    an unescaped `../me` would address another endpoint and answer 200 with the wrong body."""
    if not ID_PATTERN.fullmatch(value or ""):
        raise BackendError(
            400,
            "INVALID_ARGUMENT",
            f"{label} không hợp lệ. Dùng đúng id lấy từ công cụ trước đó.",
        )
    return quote(value, safe="")


class Backend:
    """A thin HTTP client: no cache, no state, no service account. The token decides what comes back."""

    def __init__(self) -> None:
        self._client: httpx.AsyncClient | None = None

    async def start(self) -> None:
        self._client = httpx.AsyncClient(
            base_url=settings.backend_url.rstrip("/"),
            timeout=settings.request_timeout_s,
        )

    async def stop(self) -> None:
        if self._client:
            await self._client.aclose()
            self._client = None

    async def call(self, ctx, method: str, path: str, **kwargs: Any) -> Any:
        """One backend request. Raises BackendError with the backend's own code on a refusal."""
        if self._client is None:
            raise BackendError(503, "BACKEND_DOWN", "Máy chủ SpecGate chưa sẵn sàng.")
        headers = {"Authorization": f"Bearer {personal_token(ctx)}"}
        try:
            response = await self._client.request(
                method, settings.api_prefix + path, headers=headers, **kwargs
            )
        except httpx.TimeoutException as err:
            raise BackendError(
                504, "BACKEND_TIMEOUT", "Máy chủ SpecGate trả lời quá lâu."
            ) from err
        except httpx.HTTPError as err:
            raise BackendError(
                502, "BACKEND_UNREACHABLE", "Không gọi được máy chủ SpecGate."
            ) from err
        if response.status_code >= 400:
            raise _error(response)
        if not response.content:
            return None
        return response.json()


def _error(response: httpx.Response) -> BackendError:
    """Read the `{"error": {"code", "message"}}` body the backend sends, or fall back to the status."""
    try:
        body = response.json().get("error", {})
    except (json.JSONDecodeError, ValueError):
        body = {}
    code = body.get("code") or f"HTTP_{response.status_code}"
    message = body.get("message") or "Máy chủ SpecGate từ chối yêu cầu."
    if "hội thoại" in message:
        # NFR-04: another person's conversation answers as if it did not exist. Only conversations get this
        # wording; a workspace with no brief yet must hear the real reason, not a guess about privacy.
        message = "Không tìm thấy. Nếu đây là hội thoại riêng, nó không thuộc về bạn."
    return BackendError(response.status_code, code, message)


backend = Backend()
