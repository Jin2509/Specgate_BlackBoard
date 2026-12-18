# Runs the MCP server as a real process and seeds a live workspace through the backend's own API.
import os
import socket
import subprocess
import sys
import time
import uuid
from contextlib import asynccontextmanager, contextmanager

import httpx
import httpx2
import pytest
from mcp import Client
from mcp.client.streamable_http import streamable_http_client

BACKEND = os.environ.get("MCP_BACKEND_URL", "http://127.0.0.1:8000")
API = f"{BACKEND}/api/v1"
WORKSPACE_NAME = "MCP test"


def _free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


@contextmanager
def _serve(extra_env: dict[str, str]):
    """The MCP server on a real socket, so the tests exercise the real transport, host check and streaming."""
    port = _free_port()
    env = {
        **os.environ,
        "MCP_BACKEND_URL": BACKEND,
        "MCP_ALLOWED_HOSTS": f"127.0.0.1:{port},localhost:{port}",
        "MCP_LOG_LEVEL": "warning",
        "PYTHONUTF8": "1",
        **extra_env,
    }
    process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(port),
            "--log-level",
            "warning",
        ],
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    base_url = f"http://127.0.0.1:{port}"
    deadline = time.time() + 60
    while time.time() < deadline:
        try:
            if httpx.get(f"{base_url}/health", timeout=2).status_code == 200:
                break
        except httpx.HTTPError:
            time.sleep(0.2)
    else:
        process.terminate()
        raise RuntimeError("the MCP server did not answer /health")
    try:
        yield {"base_url": base_url, "port": port}
    finally:
        process.terminate()
        process.wait(timeout=20)


def _connector(base_url: str):
    """A factory: `async with connect(token) as client` opens a session carrying that caller's token, as a harness does."""

    @asynccontextmanager
    async def connect(token: str | None):
        headers = {"Authorization": f"Bearer {token}"} if token else {}
        async with (
            httpx2.AsyncClient(headers=headers, timeout=30) as http_client,
            Client(
                streamable_http_client(f"{base_url}/mcp", http_client=http_client)
            ) as client,
        ):
            yield client

    return connect


@pytest.fixture(scope="session")
def server():
    """The server as deployed: read tools only."""
    with _serve({}) as running:
        yield running


@pytest.fixture(scope="session")
def write_server():
    """The same server with MCP_WRITE_TOOLS on, for the optional write tools."""
    with _serve({"MCP_WRITE_TOOLS": "true"}) as running:
        yield running


@pytest.fixture
def mcp(server):
    return _connector(server["base_url"])


@pytest.fixture
def write_mcp(write_server):
    return _connector(write_server["base_url"])


def _sign_in(login: str, provider: str) -> httpx.Client:
    """Sign in on the dev login, then drop the cookie: every call below uses the personal token instead."""
    response = httpx.post(
        f"{API}/auth/dev-sessions",
        json={"provider": provider, "login": login},
        timeout=30,
    )
    response.raise_for_status()
    return httpx.Client(
        base_url=API,
        headers={"Authorization": f"Bearer {response.json()['token']}"},
        timeout=30,
    )


def _pat(client: httpx.Client, label: str, scopes: str = "read") -> str:
    response = client.post(
        "/me/tokens", json={"name": f"{label} {uuid.uuid4().hex[:6]}", "scopes": scopes}
    )
    response.raise_for_status()
    return response.json()["token"]


def _account(login: str, provider: str, label: str) -> dict:
    client = _sign_in(login, provider)
    user = client.get("/me").json()["user"]
    return {
        "client": client,
        "token": _pat(client, label),
        "name": user["displayName"],
        "id": user["id"],
    }


@pytest.fixture(scope="session")
def owner():
    """The workspace owner, with their own token."""
    account = _account("trang@example.edu", "google", "mcp test owner")
    yield account
    account["client"].close()


@pytest.fixture(scope="session")
def member():
    """A second member, so a message and a highlight have a speaker other than the caller."""
    account = _account("lan-pham", "github", "mcp test member")
    yield account
    account["client"].close()


@pytest.fixture(scope="session")
def outsider():
    """Someone who asks to join and is never approved: the not-a-member path."""
    account = _account("long-tran", "github", "mcp test outsider")
    yield account
    account["client"].close()


@pytest.fixture(scope="session")
def workspace(owner, member, outsider):
    """One shared workspace with two members and seeded content, reused across runs instead of piling up copies."""
    api = owner["client"]
    existing = next(
        (w for w in api.get("/me").json()["workspaces"] if w["name"] == WORKSPACE_NAME),
        None,
    )
    if existing:
        ws_id = existing["id"]
    else:
        created = api.post(
            "/workspaces",
            json={
                "name": WORKSPACE_NAME,
                "brief": "Workspace dựng cho bộ test MCP.",
                "visibility": "discoverable",
            },
        )
        created.raise_for_status()
        ws_id = created.json()["id"]

    detail = api.get(f"/workspaces/{ws_id}").json()
    if not any(m["user"]["id"] == member["id"] for m in detail["members"]):
        code = api.get(f"/workspaces/{ws_id}/join-code").json()["code"]
        member["client"].post("/join-requests", json={"code": code}).raise_for_status()
        request_id = next(
            r["id"]
            for r in api.get(f"/workspaces/{ws_id}/join-requests").json()["pending"]
            if r["user"]["id"] == member["id"]
        )
        api.patch(
            f"/join-requests/{request_id}", json={"status": "approved"}
        ).raise_for_status()

    channel_id = api.get(f"/workspaces/{ws_id}/channels").json()[0]["id"]
    board = api.get(f"/workspaces/{ws_id}/board").json()
    if not board["columns"][0]["items"] and not board["notes"]:
        for item in (
            {"kind": "idea", "body": "Dùng Playwright cho toàn bộ UC"},
            {"kind": "idea", "body": "Tách MCP server thành dịch vụ riêng"},
            {"kind": "note", "body": "Họp nhóm thứ Tư 20h"},
        ):
            api.post(f"/workspaces/{ws_id}/board", json=item).raise_for_status()

    if not api.get(f"/workspaces/{ws_id}/tasks").json()["tasks"]:
        for body in ("Viết kịch bản UC01-UC04", "Cấu hình Caddy cho /mcp"):
            api.post(
                f"/workspaces/{ws_id}/tasks", json={"body": body}
            ).raise_for_status()

    messages = api.get(f"/workspaces/{ws_id}/channels/{channel_id}/messages").json()[
        "messages"
    ]
    if not messages:
        member["client"].post(
            f"/workspaces/{ws_id}/channels/{channel_id}/messages",
            json={"text": "Chốt danh sách use case UC01 đến UC17 trước thứ Sáu."},
        ).raise_for_status()
        member["client"].post(
            f"/workspaces/{ws_id}/channels/{channel_id}/messages",
            json={"text": "Bảng phân công cần thêm cột hạn chót."},
        ).raise_for_status()
        api.post(
            f"/workspaces/{ws_id}/channels/{channel_id}/messages",
            json={"text": "Mình lo phần Caddy và token."},
        ).raise_for_status()
        messages = api.get(
            f"/workspaces/{ws_id}/channels/{channel_id}/messages"
        ).json()["messages"]

    pending = api.get(f"/workspaces/{ws_id}/join-requests").json()["pending"]
    if not any(r["user"]["id"] == outsider["id"] for r in pending):
        code = api.get(f"/workspaces/{ws_id}/join-code").json()["code"]
        outsider["client"].post(
            "/join-requests", json={"code": code, "message": "Cho mình vào với."}
        )

    # The owner's own highlight of someone else's words, so list_highlights has something to return.
    if not api.get("/highlights", params={"workspaceId": ws_id}).json()["groups"]:
        theirs = next(
            (m for m in messages if m["senderName"].startswith(member["name"])), None
        )
        if theirs is None:
            posted = member["client"].post(
                f"/workspaces/{ws_id}/channels/{channel_id}/messages",
                json={"text": "Mình phụ trách phần kịch bản kiểm thử."},
            )
            posted.raise_for_status()
            theirs = posted.json()["messages"][0]
        api.post(
            f"/workspaces/{ws_id}/channels/{channel_id}/highlights",
            json={
                "segments": [{"messageId": theirs["id"], "text": theirs["text"]}],
                "label": "important",
            },
        ).raise_for_status()

    # The brief is built by the owner; a workspace without one answers NO_BRIEF, which is a case of its own.
    if api.get(f"/workspaces/{ws_id}/brief").status_code == 404:
        api.post(f"/workspaces/{ws_id}/brief").raise_for_status()

    return {
        "id": ws_id,
        "channelId": channel_id,
        "owner": owner,
        "member": member,
        "outsider": outsider,
    }


@pytest.fixture(scope="session")
def conversation(workspace):
    """A private conversation of the owner's, linked to the workspace."""
    api = workspace["owner"]["client"]
    mine = next(
        (
            c
            for c in api.get("/conversations").json()
            if c.get("workspaceId") == workspace["id"]
        ),
        None,
    )
    if mine:
        return mine
    created = api.post(
        "/conversations",
        json={"workspaceId": workspace["id"], "title": "Hội thoại kiểm thử MCP"},
    )
    created.raise_for_status()
    return created.json()


@pytest.fixture(scope="session")
def write_tokens(workspace):
    """Read and write tokens for the owner and the member; the write tools refuse a read-only token at the backend."""
    return {
        role: _pat(workspace[role]["client"], f"mcp test {role} writer", "read,write")
        for role in ("owner", "member")
    }
