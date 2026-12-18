"""Token scopes and credential separation (TF-14, TF-15): a read token must not write, and the two kinds must not swap.

Traceability: TC-UC19-12 (a read token cannot write, mint, or touch the key), TC-UC19-13 (a token is never a session cookie).
"""

from test_ws import api, login, shared  # noqa: F401
from test_ws_api_tokens import create_token


def _session_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_should_refuse_a_write_from_a_read_token(api):
    h, _ = login(api, "lan-pham", "Lan")
    token = create_token(api, h)["token"]
    api.cookies.clear()

    r = api.post(
        "/api/v1/workspaces",
        headers=_session_header(token),
        json={"name": "probe", "brief": "b"},
    )
    assert r.status_code == 403, r.text
    assert r.json()["error"]["code"] == "TOKEN_SCOPE"


def test_should_refuse_minting_a_write_token_from_a_read_token(api):
    h, _ = login(api, "lan-pham", "Lan")
    token = create_token(api, h)["token"]
    api.cookies.clear()

    r = api.post(
        "/api/v1/me/tokens",
        headers=_session_header(token),
        json={"name": "escalate", "scopes": "read,write"},
    )
    assert r.status_code == 403, r.text
    assert r.json()["error"]["code"] == "TOKEN_SCOPE"


def test_should_refuse_reading_the_token_list_with_a_token(api):
    h, _ = login(api, "lan-pham", "Lan")
    token = create_token(api, h)["token"]
    api.cookies.clear()

    r = api.get("/api/v1/me/tokens", headers=_session_header(token))
    assert r.status_code == 403, r.text
    assert r.json()["error"]["code"] == "TOKEN_SCOPE"


def test_should_refuse_touching_the_api_key_with_a_token(api):
    h, _ = login(api, "lan-pham", "Lan")
    token = create_token(api, h, scopes="read,write")["token"]
    api.cookies.clear()

    r = api.delete("/api/v1/me/key", headers=_session_header(token))
    assert r.status_code == 403, r.text
    assert r.json()["error"]["code"] == "TOKEN_SCOPE"


def test_should_allow_a_write_when_the_token_has_the_write_scope(api):
    h, _ = login(api, "lan-pham", "Lan")
    ws = shared(api, h)
    token = create_token(api, h, scopes="read,write")["token"]
    api.cookies.clear()

    r = api.post(
        f"/api/v1/workspaces/{ws['id']}/channels/chung/messages",
        headers=_session_header(token),
        json={"text": "written by a write token"},
    )
    assert r.status_code in (200, 201), r.text


def test_should_not_accept_a_token_in_the_session_cookie(api):
    """NFR-20, TF-15: sgt_ is a bearer credential for MCP, never a browser session."""
    h, _ = login(api, "lan-pham", "Lan")
    token = create_token(api, h)["token"]
    api.cookies.clear()
    api.cookies.set("sg_session", token)

    r = api.get("/api/v1/me")
    assert r.status_code == 401, r.text


def test_should_refuse_a_web_session_for_a_token(api):
    """NFR-20, TF-15: the web app forwards its cookie as a Bearer header, so /auth/session must not trade sgt_ for a session."""
    h, _ = login(api, "lan-pham", "Lan")
    token = create_token(api, h)["token"]
    api.cookies.clear()

    r = api.get("/api/v1/auth/session", headers=_session_header(token))
    assert r.status_code == 401, r.text
    assert r.json()["error"]["code"] == "UNAUTHENTICATED"
    assert "sg_session" not in r.cookies


def test_should_still_slide_the_session_of_a_signed_in_user(api):
    h, _ = login(api, "lan-pham", "Lan")

    r = api.get("/api/v1/auth/session", headers=h)
    assert r.status_code == 200, r.text
    assert r.json()["token"]
