"""Checks the Google and GitHub OAuth start and callback flow against a fake provider, without real credentials."""

from typing import ClassVar
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from test_ws import api  # noqa: F401

from app.config import settings
from app.ws.routers import auth
from app.ws.security import SESSION_COOKIE, sign_state

FRONTEND = "https://specgate.example.test"
PUBLIC_API = "https://specgate.example.test"
GOOGLE_PROFILE = {"sub": "google-sub-1", "email": "lan@gmail.test", "name": "Lan Pham"}
GITHUB_PROFILE = {"id": 4242, "login": "lan-pham", "name": "Lan"}


class FakeResponse:
    def __init__(self, payload: dict, status: int = 200):
        self.payload, self.status = payload, status

    def raise_for_status(self):
        if self.status >= 400:
            raise httpx.HTTPStatusError("provider refused", request=None, response=None)
        return self

    def json(self):
        return self.payload


class FakeProvider:
    """Stands in for httpx.AsyncClient inside the auth router and records what the backend sent."""

    calls: ClassVar[list[tuple[str, str, dict]]] = []
    token_status = 200

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        return False

    async def post(self, url, data=None, headers=None):
        FakeProvider.calls.append(("POST", url, data or {}))
        return FakeResponse({"access_token": "provider-access-token"}, FakeProvider.token_status)

    async def get(self, url, headers=None):
        FakeProvider.calls.append(("GET", url, headers or {}))
        return FakeResponse(GOOGLE_PROFILE if "google" in url else GITHUB_PROFILE)


@pytest.fixture()
def oauth(api, monkeypatch):  # noqa: F811
    for name, value in {
        "google_client_id": "google-client",
        "google_client_secret": "google-secret",
        "github_client_id": "github-client",
        "github_client_secret": "github-secret",
        "frontend_url": FRONTEND,
        "public_api_url": PUBLIC_API,
    }.items():
        monkeypatch.setattr(settings, name, value)
    FakeProvider.calls = []
    FakeProvider.token_status = 200
    monkeypatch.setattr(auth.httpx, "AsyncClient", FakeProvider)
    return api


def _callback(client, provider: str, **params):
    return client.get(f"/api/v1/auth/{provider}/callback", params=params, follow_redirects=False)


def _state(provider: str, next_: str | None = None) -> str:
    return sign_state({"next": next_, "mode": "login", "nonce": "n", "p": provider})


def test_providers_should_report_configured_oauth(oauth):
    response = oauth.get("/api/v1/auth/providers")

    assert response.json()["google"] is True
    assert response.json()["github"] is True


def test_start_should_answer_501_when_the_provider_is_not_configured(api, monkeypatch):  # noqa: F811
    monkeypatch.setattr(settings, "google_client_id", "")

    response = api.get("/api/v1/auth/google/start", follow_redirects=False)

    assert response.status_code == 501
    assert response.json()["error"]["code"] == "OAUTH_NOT_CONFIGURED"


@pytest.mark.parametrize(
    ("provider", "host"),
    [("google", "accounts.google.com"), ("github", "github.com")],
)
def test_start_should_redirect_to_the_provider_with_the_public_callback(oauth, provider, host):
    response = oauth.get(f"/api/v1/auth/{provider}/start", params={"next": "/w/x/board"}, follow_redirects=False)

    target = urlparse(response.headers["location"])
    query = parse_qs(target.query)
    assert response.status_code == 302
    assert target.hostname == host
    assert query["client_id"] == [f"{provider}-client"]
    assert query["redirect_uri"] == [f"{PUBLIC_API}/api/v1/auth/{provider}/callback"]
    assert auth.read_state(query["state"][0])["next"] == "/w/x/board"


def test_start_should_drop_an_external_next_address(oauth):
    response = oauth.get("/api/v1/auth/google/start", params={"next": "//evil.test/steal"}, follow_redirects=False)

    state = parse_qs(urlparse(response.headers["location"]).query)["state"][0]
    assert auth.read_state(state)["next"] is None


def test_callback_should_create_the_account_and_open_the_key_screen(oauth):
    response = _callback(oauth, "google", code="good-code", state=_state("google"))

    assert response.status_code == 302
    assert response.headers["location"].startswith(f"{FRONTEND}/w/")
    assert response.headers["location"].endswith("/chat/key?welcome=google")
    assert SESSION_COOKIE in response.headers["set-cookie"]
    token_call = FakeProvider.calls[0]
    assert token_call[2]["redirect_uri"] == f"{PUBLIC_API}/api/v1/auth/google/callback"


def test_callback_should_sign_a_known_github_user_in_and_open_the_wanted_page(oauth):
    _callback(oauth, "github", code="first", state=_state("github"))
    oauth.cookies.clear()

    response = _callback(oauth, "github", code="second", state=_state("github", "/w/abc/board"))

    assert response.headers["location"] == f"{FRONTEND}/w/abc/board"


def test_callback_should_mark_the_cookie_secure_when_configured(oauth, monkeypatch):
    monkeypatch.setattr(settings, "cookie_secure", True)

    response = _callback(oauth, "google", code="good-code", state=_state("google"))

    assert "secure" in response.headers["set-cookie"].lower()


def test_callback_should_return_to_login_when_the_user_cancels(oauth):
    response = _callback(oauth, "google", error="access_denied", state=_state("google", "/w/abc/board"))

    query = parse_qs(urlparse(response.headers["location"]).query)
    assert query["error"] == ["cancelled"]
    assert query["next"] == ["/w/abc/board"]
    assert FakeProvider.calls == []


@pytest.mark.parametrize("state", ["forged.state", None])
def test_callback_should_refuse_a_missing_or_forged_state(oauth, state):
    params = {"code": "good-code", **({"state": state} if state else {})}

    response = _callback(oauth, "google", **params)

    assert parse_qs(urlparse(response.headers["location"]).query)["error"] == ["oauth"]
    assert SESSION_COOKIE not in response.headers.get("set-cookie", "")


def test_callback_should_refuse_a_state_issued_for_another_provider(oauth):
    response = _callback(oauth, "github", code="good-code", state=_state("google"))

    assert parse_qs(urlparse(response.headers["location"]).query)["error"] == ["oauth"]


def test_callback_should_report_a_provider_failure_without_creating_an_account(oauth):
    FakeProvider.token_status = 401

    response = _callback(oauth, "google", code="expired-code", state=_state("google"))

    assert parse_qs(urlparse(response.headers["location"]).query)["error"] == ["oauth"]
    assert oauth.get("/api/v1/auth/dev-accounts", params={"provider": "google"}).json() == []
