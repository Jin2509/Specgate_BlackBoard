# Runs the Lab 2 unit cases of create_token by calling it directly.
import pytest
from fastapi import Request
from pydantic import ValidationError
from sqlalchemy import select

from app.errors import ApiError
from app.ws import models as m
from app.ws.api_tokens import hash_token
from app.ws.deps import current_user
from app.ws.routers.me import TokenIn, create_token, list_tokens

from unit_case_data import create_user, expect_api_error, expect_invalid_field


@pytest.fixture()
def lan(session) -> m.User:
    return create_user(session, "Lan")


def check_invalid_request_is_refused(fields, field, error_type):
    with expect_invalid_field(field, error_type):
        TokenIn(**fields)


class TestCreateToken:
    def test_create_token_utcid01_shows_token_once_and_stores_only_its_hash(self, session, lan):
        created = create_token(TokenIn(name="Claude Code trên laptop", scopes="read"), lan, session)

        token = created["token"]
        stored = session.scalars(select(m.ApiToken)).one()
        assert token.startswith("sgt_") and stored.scopes == "read"
        assert stored.token_hash == hash_token(token)
        assert token not in str(list_tokens(lan, session))

    def test_create_token_utcid02_grants_read_and_write(self, session, lan):
        fields = {"scopes": "read,write"}
        scopes = "read,write"
        create_token(TokenIn(name="a", **fields), lan, session)

        assert session.scalars(select(m.ApiToken)).one().scopes == scopes

    def test_create_token_utcid03_refuses_name_of_61_characters(self):
        check_invalid_request_is_refused({"name": "t" * 61}, "name", "string_too_long")

    def test_create_token_utcid04_refuses_unknown_scope(self):
        check_invalid_request_is_refused({"name": "a", "scopes": "admin"}, "scopes", "literal_error")

    def test_create_token_utcid05_refuses_visitor_who_is_not_signed_in(self, session):
        request = Request({"type": "http", "headers": []})

        # create_token() receives its user from current_user(), which is where a visitor is turned away.
        with expect_api_error(401, "UNAUTHENTICATED", "Bạn cần đăng nhập."):
            current_user(request, None, session)

    @pytest.mark.xfail(strict=True, reason="UC18.CREATE.E1: a name made of spaces creates a token with an empty name")
    def test_create_token_utcid06_refuses_name_made_of_spaces(self, session, lan):
        with pytest.raises((ApiError, ValidationError)):
            create_token(TokenIn(name="   "), lan, session)

        assert session.scalars(select(m.ApiToken)).all() == []
