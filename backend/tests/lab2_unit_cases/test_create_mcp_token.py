# Runs the Lab 2 unit cases of CreateMcpToken by calling create_token directly.
import pytest
from fastapi import Request
from sqlalchemy import select

from app.ws import models as m
from app.ws.api_tokens import hash_token
from app.ws.deps import current_user
from app.ws.routers.me import TokenIn, create_token, list_tokens

from unit_case_data import create_user, expect_api_error, expect_invalid_field


@pytest.fixture()
def lan(session) -> m.User:
    return create_user(session, "Lan")


class TestCreateMcpToken:
    def test_utcid01_shows_token_once_and_stores_only_its_hash(self, session, lan):
        created = create_token(TokenIn(name="Claude Code trên laptop", scopes="read"), lan, session)

        token = created["token"]
        stored = session.scalars(select(m.ApiToken)).one()
        assert token.startswith("sgt_") and stored.scopes == "read"
        assert stored.token_hash == hash_token(token)
        assert token not in str(list_tokens(lan, session))

    @pytest.mark.parametrize(("fields", "scopes"), [
        pytest.param({"scopes": "read,write"}, "read,write", id="utcid02-read-and-write"),
        pytest.param({}, "read", id="utcid03-default"),
    ])
    def test_token_gets_requested_scopes(self, session, lan, fields, scopes):
        create_token(TokenIn(name="a", **fields), lan, session)

        assert session.scalars(select(m.ApiToken)).one().scopes == scopes

    def test_utcid04_keeps_name_of_60_characters(self, session, lan):
        assert create_token(TokenIn(name="t" * 60), lan, session)["name"] == "t" * 60

    @pytest.mark.parametrize(("fields", "field", "error_type"), [
        pytest.param({"name": "t" * 61}, "name", "string_too_long", id="utcid05-61-characters"),
        pytest.param({"name": ""}, "name", "string_too_short", id="utcid06-empty-name"),
        pytest.param({"name": "a", "scopes": "admin"}, "scopes", "literal_error", id="utcid07-unknown-scope"),
    ])
    def test_invalid_request_is_refused(self, fields, field, error_type):
        with expect_invalid_field(field, error_type):
            TokenIn(**fields)

    def test_utcid08_refuses_visitor_who_is_not_signed_in(self, session):
        request = Request({"type": "http", "headers": []})

        # create_token() receives its user from current_user(), which is where a visitor is turned away.
        with expect_api_error(401, "UNAUTHENTICATED", "Bạn cần đăng nhập."):
            current_user(request, None, session)
