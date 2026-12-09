"""Personal access tokens for the MCP server (flow §15): minting, using, revoking, and what a token may never reveal."""

from datetime import timedelta

from sqlalchemy import select, update

from app.db import SessionLocal
from app.ws import api_tokens
from app.ws import models as m
from test_ws import api, login  # noqa: F401


def create_token(c, h, name="[CC] trên laptop", scopes="read"):
    r = c.post("/api/v1/me/tokens", headers=h, json={"name": name, "scopes": scopes})
    assert r.status_code == 201, r.text
    return r.json()


def test_should_show_the_token_once_and_never_again(api):
    h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, h)
    assert created["token"].startswith("sgt_")
    assert created["prefix"] == created["token"][:12]
    assert created["scopes"] == ["read"]
    assert created["expiresAt"] is None

    listed = api.get("/api/v1/me/tokens", headers=h).json()
    assert len(listed) == 1
    assert "token" not in listed[0]
    assert "tokenHash" not in listed[0] and "token_hash" not in listed[0]


def test_should_authenticate_with_the_token_instead_of_a_session(api):
    h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, h)
    api.cookies.clear()

    r = api.get("/api/v1/me", headers={"Authorization": f"Bearer {created['token']}"})
    assert r.status_code == 200, r.text
    assert r.json()["user"]["displayName"] == "Lan"


def test_should_store_only_a_hash(api):
    h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, h)
    with SessionLocal() as s:
        row = s.scalar(select(m.ApiToken))
        assert row.token_hash != created["token"]
        assert row.token_hash == api_tokens.hash_token(created["token"])
        assert len(row.token_hash) == 64


def test_should_refuse_revoked_token(api):
    h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, h)
    auth = {"Authorization": f"Bearer {created['token']}"}
    assert api.get("/api/v1/me", headers=auth).status_code == 200

    assert api.delete(f"/api/v1/me/tokens/{created['id']}", headers=h).status_code == 204
    r = api.get("/api/v1/me", headers=auth)
    assert r.status_code == 401
    assert r.json()["error"]["code"] == "UNAUTHENTICATED"


def test_should_refuse_unknown_and_malformed_tokens(api):
    api.cookies.clear()
    for value in ("sgt_not-a-real-token", "sgt_", "garbage"):
        r = api.get("/api/v1/me", headers={"Authorization": f"Bearer {value}"})
        assert r.status_code == 401, value


def test_should_refuse_expired_token(api):
    h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, h)
    with SessionLocal() as s:
        s.execute(update(m.ApiToken).values(expires_at=m.now() - timedelta(minutes=1)))
        s.commit()
    r = api.get("/api/v1/me", headers={"Authorization": f"Bearer {created['token']}"})
    assert r.status_code == 401


def test_should_not_let_someone_revoke_another_persons_token(api):
    lan_h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, lan_h)
    long_h, _ = login(api, "long-tran", "Long")

    r = api.delete(f"/api/v1/me/tokens/{created['id']}", headers=long_h)
    assert r.status_code == 404
    assert api.get("/api/v1/me", headers={"Authorization": f"Bearer {created['token']}"}).status_code == 200


def test_should_delete_only_revoked_tokens_and_keep_live_ones(api):
    h, _ = login(api, "lan-pham", "Lan")
    live = create_token(api, h, name="live")
    old = create_token(api, h, name="old")
    assert api.delete(f"/api/v1/me/tokens/{old['id']}", headers=h).status_code == 204

    r = api.delete("/api/v1/me/tokens/revoked", headers=h)
    assert r.status_code == 200, r.text
    assert r.json() == {"deletedCount": 1}
    assert [t["name"] for t in api.get("/api/v1/me/tokens", headers=h).json()] == ["live"]
    assert api.get("/api/v1/me", headers={"Authorization": f"Bearer {live['token']}"}).status_code == 200


def test_should_not_delete_another_persons_revoked_tokens(api):
    lan_h, _ = login(api, "lan-pham", "Lan")
    lan_token = create_token(api, lan_h)
    assert api.delete(f"/api/v1/me/tokens/{lan_token['id']}", headers=lan_h).status_code == 204
    long_h, _ = login(api, "long-tran", "Long")

    assert api.delete("/api/v1/me/tokens/revoked", headers=long_h).json() == {"deletedCount": 0}
    assert len(api.get("/api/v1/me/tokens", headers=lan_h).json()) == 1


def test_should_not_let_a_read_token_delete_revoked_tokens(api):
    h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, h)
    api.cookies.clear()

    r = api.delete("/api/v1/me/tokens/revoked", headers={"Authorization": f"Bearer {created['token']}"})
    assert r.status_code == 403


def test_should_record_last_used_at_at_most_once_a_minute(api):
    h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, h)
    auth = {"Authorization": f"Bearer {created['token']}"}

    api.get("/api/v1/me", headers=auth)
    with SessionLocal() as s:
        first = s.scalar(select(m.ApiToken.last_used_at))
    assert first is not None

    api.get("/api/v1/me", headers=auth)
    with SessionLocal() as s:
        assert s.scalar(select(m.ApiToken.last_used_at)) == first


def test_should_validate_the_token_request(api):
    h, _ = login(api, "lan-pham", "Lan")
    assert api.post("/api/v1/me/tokens", headers=h, json={"name": ""}).status_code == 400
    assert api.post("/api/v1/me/tokens", headers=h, json={"name": "x", "scopes": "admin"}).status_code == 400
    assert api.post("/api/v1/me/tokens", headers=h, json={"name": "x" * 61}).status_code == 400


def test_should_never_leak_a_token_through_the_api_surface(api):
    h, _ = login(api, "lan-pham", "Lan")
    created = create_token(api, h)
    auth = {"Authorization": f"Bearer {created['token']}"}
    secret_body = created["token"][len(created["prefix"]):]
    for path in ("/api/v1/me", "/api/v1/me/tokens", "/api/v1/me/badges", "/api/v1/auth/session"):
        text = api.get(path, headers=auth).text
        assert created["token"] not in text, path
        # The prefix is meant to be visible; the random part after it must never be.
        assert secret_body not in text, path
        assert api_tokens.hash_token(created["token"]) not in text, path
