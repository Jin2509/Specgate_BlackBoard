# Runs the Lab 2 unit cases of CreatePrivateHighlight by calling create_private directly.
from dataclasses import dataclass

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers.private_highlights import NewPrivate, create_private

from unit_case_data import MODEL, expect_api_error, expect_invalid_field

QUESTION = "Nên chọn cơ sở dữ liệu nào?"
PASSAGE = "Đây là câu hỏi đầu tiên của hội thoại"


@dataclass(frozen=True)
class Chat:
    conversation: m.Conversation
    question: m.Turn
    answer: m.Turn
    failed_answer: m.Turn


@pytest.fixture()
def chat(session, team) -> Chat:
    """Save a conversation of Lan with a question, its answer and an answer that failed."""
    conversation = m.Conversation(owner_id=team.lan.id, title=QUESTION)
    session.add(conversation)
    session.flush()
    turns = [
        m.Turn(conversation_id=conversation.id, seq=1, role="user", text=QUESTION),
        m.Turn(conversation_id=conversation.id, seq=2, role="assistant", text=f"{PASSAGE}. Nên bắt đầu với SQLite.",
               model=MODEL),
        m.Turn(conversation_id=conversation.id, seq=3, role="assistant", text="Key đã hết hạn mức.", model=MODEL,
               error="quota"),
    ]
    session.add_all(turns)
    session.commit()
    return Chat(conversation, *turns)


def new_private(chat: Chat, turn: m.Turn, text: str = PASSAGE, color: str = "yellow") -> NewPrivate:
    return NewPrivate(conversationId=chat.conversation.id, turnId=turn.id, text=text, color=color)


def create_saved_highlights(session: Session, owner: m.User, count: int) -> None:
    session.add_all(m.PrivateHighlight(owner_id=owner.id, kind="passage", speaker_kind="agent", original_text=PASSAGE,
                                       text=PASSAGE, color="yellow") for _ in range(count))
    session.commit()


def count_highlights(session: Session) -> int:
    return session.scalar(select(func.count()).select_from(m.PrivateHighlight))


class TestCreatePrivateHighlight:
    def test_utcid01_saves_agent_words_with_model(self, session, team, chat):
        saved = create_private(new_private(chat, chat.answer), team.lan, session)

        assert (saved["speakerKind"], saved["model"], saved["color"], saved["text"]) == (
            "agent", MODEL, "yellow", PASSAGE)

    def test_utcid02_saves_own_question(self, session, team, chat):
        saved = create_private(new_private(chat, chat.question, QUESTION, "green"), team.lan, session)

        assert (saved["speakerKind"], saved["speaker"], saved["color"]) == ("human", "Lan", "green")

    def test_utcid03_hides_conversation_of_another_person(self, session, team, chat):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy hội thoại."):
            create_private(new_private(chat, chat.answer), team.long, session)

    def test_utcid04_refuses_failed_answer(self, session, team, chat):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy lượt này trong hội thoại."):
            create_private(new_private(chat, chat.failed_answer, chat.failed_answer.text[:10]), team.lan, session)

    def test_utcid05_refuses_blank_passage(self, session, team, chat):
        with expect_api_error(400, "EMPTY", "Đoạn được chọn đang trống."):
            create_private(new_private(chat, chat.answer, "   "), team.lan, session)

    def test_utcid06_refuses_words_not_in_turn(self, session, team, chat):
        with expect_api_error(400, "NOT_IN_TURN", "Đoạn được chọn không có trong lượt này."):
            create_private(new_private(chat, chat.answer, "Câu này agent không hề viết"), team.lan, session)

    def test_utcid07_refuses_unknown_color(self, chat):
        with expect_invalid_field("color", "literal_error"):
            new_private(chat, chat.answer, color="red")

    def test_utcid08_saves_highlight_number_200(self, session, team, chat):
        create_saved_highlights(session, team.lan, 199)

        create_private(new_private(chat, chat.answer), team.lan, session)

        assert count_highlights(session) == 200

    def test_utcid09_refuses_highlight_number_201(self, session, team, chat):
        create_saved_highlights(session, team.lan, 200)

        with expect_api_error(409, "HIGHLIGHT_LIMIT", "Bạn đã có 200 highlight riêng, mức tối đa. "
                                                      'Dùng "Dọn dẹp" để xóa bớt rồi lưu tiếp.'):
            create_private(new_private(chat, chat.answer), team.lan, session)
        assert count_highlights(session) == 200
