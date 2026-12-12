# Proves each call carries the caller's own token: missing, forged and revoked tokens never reach data.
# Traceability: TC-UC19-07 (missing/forged token), TC-UC19-13 (session token refused), TC-UC18-05 (revocation is the kill switch).
import httpx2
from conftest import API


def _text(result) -> str:
    return result.content[0].text if result.content else ""


async def test_rejects_a_call_without_a_token(mcp):
    async with mcp(None) as client:
        result = await client.call_tool("whoami", {})
    assert result.is_error
    assert "UNAUTHENTICATED" in _text(result)


async def test_rejects_a_forged_token(mcp):
    async with mcp("sgt_not-a-real-token") as client:
        result = await client.call_tool("whoami", {})
    assert result.is_error
    assert "UNAUTHENTICATED" in _text(result)


async def test_rejects_a_revoked_token(mcp, owner):
    """flow §15: revocation is the only kill switch, since tokens never expire."""
    created = (
        owner["client"]
        .post("/me/tokens", json={"name": "revoke me", "scopes": "read"})
        .json()
    )
    token = created["token"]
    async with mcp(token) as client:
        assert not (await client.call_tool("whoami", {})).is_error
    owner["client"].delete(f"/me/tokens/{created['id']}").raise_for_status()
    async with mcp(token) as client:
        result = await client.call_tool("whoami", {})
    assert result.is_error and "UNAUTHENTICATED" in _text(result)


async def test_answers_whoami_for_the_token_owner(mcp, owner):
    async with mcp(owner["token"]) as client:
        result = await client.call_tool("whoami", {})
    assert not result.is_error
    assert f'"displayName": "{owner["name"]}"' in _text(result)


async def test_never_returns_the_api_key_or_the_token(mcp, owner):
    async with mcp(owner["token"]) as client:
        for name in ("whoami", "list_workspaces"):
            body = _text(await client.call_tool(name, {}))
            assert owner["token"] not in body
            assert "sgt_" not in body


async def test_keeps_working_after_a_website_sign_out(mcp, owner):
    """flow §15: the token is separate from the browser session, so signing out must not break it."""
    async with httpx2.AsyncClient(timeout=30) as http:
        session = (
            await http.post(
                f"{API}/auth/dev-sessions",
                json={"provider": "google", "login": "trang@example.edu"},
            )
        ).json()
        signed_out = await http.delete(
            f"{API}/auth/session",
            headers={"Authorization": f"Bearer {session['token']}"},
        )
    assert signed_out.status_code == 204
    async with mcp(owner["token"]) as client:
        assert not (await client.call_tool("whoami", {})).is_error


async def test_refuses_a_request_whose_host_is_not_allowed(server):
    """flow §15: the DNS-rebinding guard answers 421, which a harness reports only as "cannot connect"."""
    async with httpx2.AsyncClient(timeout=30) as http:
        response = await http.post(
            f"{server['base_url']}/mcp",
            headers={"Host": "evil.example"},
            json={"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
        )
    assert response.status_code == 421


async def test_rejects_a_web_session_token(mcp, owner):
    """NFR-20, TF-16: the MCP endpoint takes personal access tokens only, not a browser session token."""
    session = owner["client"].get("/me").request.headers["Authorization"]
    async with mcp(session.removeprefix("Bearer ")) as client:
        result = await client.call_tool("whoami", {})
    assert result.is_error
    assert "UNAUTHENTICATED" in _text(result)
