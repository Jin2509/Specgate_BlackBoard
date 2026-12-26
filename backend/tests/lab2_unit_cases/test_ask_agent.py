# Runs the Lab 2 unit cases of AskAgent by calling ask directly.
import asyncio

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers.conversations import Ask, ask

from unit_case_data import create_key, expect_api_error, expect_invalid_field

FIRST_QUESTION = "Nên chọn SQLite hay Postgres?"


def create_conversation(session: Session, owner: m.User) -> m.Conversation:
    conversation = m.Conversation(owner_id=owner.id)
    session.add(conversation)
    session.commit()
    return conversation


@pytest.fixture()
def conversation(session, team) -> m.Conversation:
    """Open a new conversation of Lan, who has saved an API key."""
    create_key(session, team.lan)
    return create_conversation(session, team.lan)


def ask_question(session: Session, conversation: m.Conversation, user: m.User, text: str) -> dict:
    return asyncio.run(ask(conversation.id, Ask(text=text), False, user, session))


class TestAskAgent:
    def test_utcid01_saves_question_and_answer_and_sets_title(self, session, team, conversation):
        ask_question(session, conversation, team.lan, FIRST_QUESTION)

        turns = session.scalars(select(m.Turn).order_by(m.Turn.seq)).all()
        assert [turn.role for turn in turns] == ["user", "assistant"]
        assert turns[0].text == FIRST_QUESTION
        assert turns[1].text and turns[1].error is None
        assert conversation.title == FIRST_QUESTION

    def test_utcid02_keeps_title_after_second_question(self, session, team, conversation):
        ask_question(session, conversation, team.lan, FIRST_QUESTION)

        answer = ask_question(session, conversation, team.lan, "Còn MySQL thì sao?")

        assert answer["turn"]["role"] == "assistant"
        assert "error" not in answer
        assert conversation.title == FIRST_QUESTION

    @pytest.mark.parametrize(("question", "title"), [
        pytest.param("Dòng một của câu hỏi\nDòng hai của câu hỏi", "Dòng một của câu hỏi", id="utcid03"),
        pytest.param("x" * 48, "x" * 48, id="utcid04"),
        pytest.param("y" * 49, "y" * 47 + "…", id="utcid05"),
    ])
    def test_title_comes_from_first_line(self, session, team, conversation, question, title):
        ask_question(session, conversation, team.lan, question)

        assert conversation.title == title

    def test_utcid06_refuses_blank_question(self, session, team, conversation):
        with expect_api_error(400, "EMPTY", "Câu hỏi đang trống."):
            ask_question(session, conversation, team.lan, "   ")

    def test_utcid07_refuses_empty_question(self):
        with expect_invalid_field("text", "string_too_short"):
            Ask(text="")

    def test_utcid08_answers_question_of_20000_characters(self, session, team, conversation):
        answer = ask_question(session, conversation, team.lan, "x" * 20_000)

        assert answer["turn"]["role"] == "assistant"
        assert "error" not in answer

    def test_utcid09_refuses_question_of_20001_characters(self):
        with expect_invalid_field("text", "string_too_long"):
            Ask(text="x" * 20_001)

    def test_utcid10_hides_conversation_of_another_person(self, session, team, conversation):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy hội thoại."):
            ask_question(session, conversation, team.long, "Chào")

    def test_utcid11_refuses_user_without_api_key(self, session, team):
        own_conversation = create_conversation(session, team.long)

        with expect_api_error(409, "NO_KEY", "Bạn cần nhập API key trước khi chat."):
            ask_question(session, own_conversation, team.long, "Chào")
