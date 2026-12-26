# Runs the Lab 2 unit cases of save_key by calling it directly.
import asyncio
import json

import pytest
from sqlalchemy.orm import Session

from app.config import settings
from app.errors import ApiError
from app.ws import models as m
from app.ws.routers.me import KeyIn, save_key
from app.ws.security import decrypt_key

from unit_case_data import API_KEY, EMPTY_QUOTA_KEY, create_user, expect_api_error

OPUS = "claude-opus-5-5"


@pytest.fixture()
def lan(session) -> m.User:
    return create_user(session, "Lan")


def save(session: Session, user: m.User, api_key: str = API_KEY, **fields: str) -> dict:
    return asyncio.run(save_key(KeyIn(**{"provider": "anthropic", "apiKey": api_key, **fields}), user, session))


class TestSaveKey:
    def test_save_key_utcid01_encrypts_key_and_shows_only_last_4_characters(self, session, lan):
        saved = save(session, lan)

        stored = session.get(m.ProviderKey, lan.id)
        assert API_KEY.encode() not in stored.secret and decrypt_key(stored.secret) == API_KEY
        assert stored.key_last4 == "1234"
        assert "1234" in json.dumps(saved) and API_KEY not in json.dumps(saved)

    def test_save_key_utcid02_saves_chosen_model(self, session, lan):
        save(session, lan, model=OPUS)

        assert session.get(m.ProviderKey, lan.id).model == OPUS

    def test_save_key_utcid03_does_not_save_refused_key(self, session, lan):
        with expect_api_error(400, "KEY_INVALID_KEY", "Nhà cung cấp từ chối key này. Kiểm tra lại key."):
            save(session, lan, "short")
        assert session.get(m.ProviderKey, lan.id) is None

    def test_save_key_utcid04_keeps_old_key_when_new_one_has_no_quota(self, session, lan):
        save(session, lan)

        with expect_api_error(400, "KEY_QUOTA", "Key đã hết hạn mức hoặc bị giới hạn tốc độ. "
                                                "Thử lại sau hoặc dùng key khác."):
            save(session, lan, EMPTY_QUOTA_KEY)
        assert session.get(m.ProviderKey, lan.id).key_last4 == "1234"

    def test_save_key_utcid05_refuses_address_that_is_not_https(self, session, lan):
        with expect_api_error(400, "KEY_BAD_URL", "Địa chỉ API không hợp lệ. Dùng dạng https://…/v1."):
            save(session, lan, provider="openai-compatible", baseUrl="ftp://x")

    def test_save_key_utcid06_refuses_model_the_key_does_not_offer(self, session, lan):
        with expect_api_error(400, "MODEL_NOT_AVAILABLE", "Mô hình này không có trong danh sách của key."):
            save(session, lan, model="khong-co-mo-hinh-nay")
        assert session.get(m.ProviderKey, lan.id) is None

    def test_save_key_utcid07_refuses_address_inside_the_server_network(self, session, lan, monkeypatch):
        # The fake provider skips the address check; the refusal comes before any call leaves the machine.
        monkeypatch.setattr(settings, "llm_fake", False)
        monkeypatch.setattr(settings, "allow_private_base_urls", False)

        with pytest.raises(ApiError) as caught:
            save(session, lan, provider="openai-compatible", baseUrl="https://127.0.0.1/v1")

        assert (caught.value.status, caught.value.code) == (400, "KEY_BAD_URL")
        assert session.get(m.ProviderKey, lan.id) is None
