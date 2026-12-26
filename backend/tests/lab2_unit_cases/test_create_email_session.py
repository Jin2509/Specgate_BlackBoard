# Runs the Lab 2 unit cases of create_email_session by calling it directly.
from datetime import timedelta

import pytest
from fastapi import Response
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.ws import email_codes
from app.ws import models as m
from app.ws.routers.auth import EMAIL_PROVIDER, EmailSessionRequest, create_email_session, upsert_identity

from unit_case_data import expect_api_error

EMAIL = "lan@example.edu"
INVALID_CODE = "Mã sai hoặc đã hết hạn. Gửi mã mới rồi thử lại."


@pytest.fixture()
def code(session) -> str:
    """Issue the code the server would have sent to Lan's address."""
    issued = email_codes.issue(session, EMAIL)
    session.commit()
    return issued


def sign_in(session: Session, code: str, name: str | None = None, email: str = EMAIL) -> tuple[dict, Response]:
    response = Response()
    body = EmailSessionRequest(email=email, code=code, displayName=name)
    return create_email_session(body, response, session), response


def to_wrong_code(code: str) -> str:
    return "111111" if code == "000000" else "000000"


def enter_wrong_code(session: Session, code: str, count: int) -> None:
    for _ in range(count):
        with pytest.raises(ApiError):
            sign_in(session, to_wrong_code(code), "Lan")


class TestCreateEmailSession:
    def test_create_email_session_utcid01_signs_in_existing_account_and_sets_cookie(self, session, code):
        lan, _ = upsert_identity(session, EMAIL_PROVIDER, EMAIL, EMAIL, "Lan")

        signed_in, response = sign_in(session, code)

        assert (signed_in["created"], signed_in["user"]["id"]) == (False, lan.id)
        assert response.headers["set-cookie"].startswith("sg_session=")

    def test_create_email_session_utcid02_creates_account_with_collapsed_name(self, session, code):
        signed_in, _ = sign_in(session, code, "  Lan   Phạm ")

        assert (signed_in["created"], signed_in["user"]["displayName"]) == (True, "Lan Phạm")

    def test_create_email_session_utcid03_asks_new_address_for_name_and_keeps_code(self, session, code):
        with expect_api_error(409, "NAME_REQUIRED", "Email này chưa có tài khoản. Nhập tên hiển thị để tạo."):
            sign_in(session, code)

        assert sign_in(session, code, "Lan")[0]["created"] is True

    def test_create_email_session_utcid04_refuses_wrong_code(self, session, code):
        with expect_api_error(400, "EMAIL_CODE_INVALID", INVALID_CODE):
            sign_in(session, to_wrong_code(code), "Lan")

    def test_create_email_session_utcid05_refuses_code_older_than_10_minutes(self, session, code, monkeypatch):
        late = m.now() + timedelta(minutes=10, seconds=1)
        monkeypatch.setattr(m, "now", lambda: late)

        with expect_api_error(400, "EMAIL_CODE_INVALID", INVALID_CODE):
            sign_in(session, code, "Lan")

    def test_create_email_session_utcid06_refuses_code_after_5_wrong_attempts(self, session, code):
        enter_wrong_code(session, code, 5)

        with expect_api_error(400, "EMAIL_CODE_INVALID", INVALID_CODE):
            sign_in(session, code, "Lan")

    def test_create_email_session_utcid07_refuses_malformed_email(self, session):
        with expect_api_error(400, "INVALID_EMAIL", "Email chưa đúng dạng, ví dụ ten@gmail.com."):
            sign_in(session, "123456", email="lan@")

    @pytest.mark.xfail(strict=True, reason="FR-01: a next address with a backslash leaves the website after sign in")
    def test_create_email_session_utcid08_ignores_next_address_of_another_website(self, session, code):
        upsert_identity(session, EMAIL_PROVIDER, EMAIL, EMAIL, "Lan")
        body = EmailSessionRequest(email=EMAIL, code=code, next="/\\evil.example")

        assert create_email_session(body, Response(), session)["redirect"] == "/"

    def test_create_email_session_utcid09_accepts_name_of_40_characters_but_not_41(self, session, code):
        with expect_api_error(400, "INVALID_NAME", "Tên hiển thị tối đa 40 ký tự."):
            sign_in(session, code, "n" * 41)

        assert sign_in(session, code, "n" * 40)[0]["user"]["displayName"] == "n" * 40
