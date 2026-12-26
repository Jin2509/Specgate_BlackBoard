# Runs the Lab 2 unit cases of summarize_for_team by calling it directly.
import asyncio

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers import conversations

from unit_case_data import EMPTY_QUOTA_KEY, MODEL, create_key, create_private_highlight, expect_api_error


def create_conversation(session: Session, owner: m.User, answers: list[m.Turn]) -> m.Conversation:
    conversation = m.Conversation(owner_id=owner.id, title="Chọn cơ sở dữ liệu")
    session.add(conversation)
    session.flush()
    turns = [m.Turn(role="user", text="Nên chọn cơ sở dữ liệu nào?"), *answers]
    for seq, turn in enumerate(turns, 1):
        turn.conversation_id, turn.seq = conversation.id, seq
    session.add_all(turns)
    session.commit()
    return conversation


def create_answer() -> m.Turn:
    return m.Turn(role="assistant", text="Nên bắt đầu với SQLite.", model=MODEL)


@pytest.fixture()
def conversation(session, team) -> m.Conversation:
    return create_conversation(session, team.lan, [create_answer()])


def summarize(session: Session, conversation: m.Conversation, user: m.User) -> dict:
    return asyncio.run(conversations.summarize_for_team(conversation.id, user, session))


def count_highlights(session: Session) -> int:
    return session.scalar(select(func.count()).select_from(m.PrivateHighlight))


class TestSummarizeForTeam:
    def test_summarize_for_team_utcid01_saves_summary_as_private_highlight(self, session, team, conversation):
        create_key(session, team.lan)

        saved = summarize(session, conversation, team.lan)

        assert (saved["kind"], saved["color"], saved["sends"]) == ("summary", "purple", [])
        assert session.query(m.Message).count() == 0

    def test_summarize_for_team_utcid02_refuses_conversation_without_answer(self, session, team):
        create_key(session, team.lan)
        conversation = create_conversation(session, team.lan, [])

        with expect_api_error(409, "EMPTY", "Hội thoại chưa có câu trả lời nào để tóm tắt."):
            summarize(session, conversation, team.lan)

    def test_summarize_for_team_utcid03_refuses_user_without_api_key(self, session, team, conversation):
        with expect_api_error(409, "NO_KEY", "Bạn cần nhập API key trước khi chat."):
            summarize(session, conversation, team.lan)

    def test_summarize_for_team_utcid04_hides_conversation_of_another_person(self, session, team, conversation):
        create_key(session, team.long)

        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy hội thoại."):
            summarize(session, conversation, team.long)

    def test_summarize_for_team_utcid05_refuses_highlight_number_201(self, session, team, conversation):
        create_key(session, team.lan)
        for _ in range(200):
            create_private_highlight(session, team.lan)

        with expect_api_error(409, "HIGHLIGHT_LIMIT", "Bạn đã có 200 highlight riêng, mức tối đa. "
                                                      'Dùng "Dọn dẹp" để xóa bớt rồi lưu tiếp.'):
            summarize(session, conversation, team.lan)

    def test_summarize_for_team_utcid06_saves_nothing_when_key_has_no_quota(self, session, team, conversation):
        create_key(session, team.lan, EMPTY_QUOTA_KEY)

        with expect_api_error(502, "PROVIDER_QUOTA", "Key đã hết hạn mức hoặc bị giới hạn tốc độ. "
                                                     "Thử lại sau hoặc dùng key khác."):
            summarize(session, conversation, team.lan)
        assert count_highlights(session) == 0
