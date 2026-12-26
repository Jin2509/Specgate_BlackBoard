# Runs the Lab 2 unit cases of ask by calling it directly.
import asyncio
import json

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers.conversations import Ask, ask
from app.ws.service import iso

from unit_case_data import EMPTY_QUOTA_KEY, MODEL, create_key, expect_api_error, expect_invalid_field

FIRST_QUESTION = "Nên chọn SQLite hay Postgres?"
QUOTA_MESSAGE = "Key đã hết hạn mức hoặc bị giới hạn tốc độ. Thử lại sau hoặc dùng key khác."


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


def stream_question(session: Session, conversation: m.Conversation, user: m.User, text: str,
                    stop_after: int | None = None) -> list[tuple[str, dict]]:
    """Read the events of a streamed answer; stopping early closes the stream as pressing Stop does."""
    async def read() -> list[tuple[str, dict]]:
        response = await ask(conversation.id, Ask(text=text), True, user, session)
        assert response.media_type == "text/event-stream"
        assert response.headers["cache-control"] == "no-cache, no-transform"
        assert response.headers["x-accel-buffering"] == "no"
        events = []
        async for chunk in response.body_iterator:
            name, data = chunk.split("\n")[:2]
            events.append((name.removeprefix("event: "), json.loads(data.removeprefix("data: "))))
            if len(events) == stop_after:
                break
        await response.body_iterator.aclose()
        return events

    return asyncio.run(read())


def list_turns(session: Session) -> list[m.Turn]:
    return list(session.scalars(select(m.Turn).order_by(m.Turn.seq)))


def describe_question(turn: m.Turn) -> dict:
    return {"id": turn.id, "role": "user", "text": turn.text, "at": iso(turn.at)}


def describe_answer(turn: m.Turn) -> dict:
    """The fields the screen needs about an answer of Lan's agent."""
    return {"id": turn.id, "role": "assistant", "text": turn.text, "at": iso(turn.at), "model": MODEL,
            "postAs": "Claude của Lan",
            "usage": {"inputTokens": turn.input_tokens, "cachedInputTokens": 0, "cacheWriteTokens": 0,
                      "outputTokens": turn.output_tokens}}


class TestAsk:
    def test_ask_utcid01_saves_question_and_answer_and_sets_title(self, session, team, conversation):
        ask_question(session, conversation, team.lan, FIRST_QUESTION)

        turns = session.scalars(select(m.Turn).order_by(m.Turn.seq)).all()
        assert [turn.role for turn in turns] == ["user", "assistant"]
        assert turns[0].text == FIRST_QUESTION
        assert turns[1].text and turns[1].error is None
        assert conversation.title == FIRST_QUESTION

    def test_ask_utcid02_cuts_long_title_and_adds_ellipsis(self, session, team, conversation):
        question = "y" * 49
        title = "y" * 47 + "…"
        ask_question(session, conversation, team.lan, question)

        assert conversation.title == title

    def test_ask_utcid03_refuses_blank_question(self, session, team, conversation):
        with expect_api_error(400, "EMPTY", "Câu hỏi đang trống."):
            ask_question(session, conversation, team.lan, "   ")

    def test_ask_utcid04_refuses_question_of_20001_characters(self):
        with expect_invalid_field("text", "string_too_long"):
            Ask(text="x" * 20_001)

    def test_ask_utcid05_hides_conversation_of_another_person(self, session, team, conversation):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy hội thoại."):
            ask_question(session, conversation, team.long, "Chào")

    def test_ask_utcid06_refuses_user_without_api_key(self, session, team):
        own_conversation = create_conversation(session, team.long)

        with expect_api_error(409, "NO_KEY", "Bạn cần nhập API key trước khi chat."):
            ask_question(session, own_conversation, team.long, "Chào")

    def test_ask_utcid07_streams_question_then_answer_in_pieces(self, session, team, conversation):
        events = stream_question(session, conversation, team.lan, FIRST_QUESTION)

        question, answer = list_turns(session)
        names = [name for name, _ in events]
        assert names[0] == "user" and names[-1] == "done" and set(names[1:-1]) == {"delta"}
        assert events[0][1] == {"turn": describe_question(question), "conversationId": conversation.id}
        assert "".join(data["text"] for name, data in events if name == "delta").strip() == answer.text
        assert events[-1][1] == {"turn": describe_answer(answer)}
        assert answer.input_tokens > 0 and answer.output_tokens > 0

    def test_ask_utcid08_reports_provider_error_and_keeps_question(self, session, team):
        create_key(session, team.lan, EMPTY_QUOTA_KEY)
        conversation = create_conversation(session, team.lan)

        events = stream_question(session, conversation, team.lan, FIRST_QUESTION)

        question, notice = list_turns(session)
        assert [name for name, _ in events] == ["user", "error"]
        assert question.text == FIRST_QUESTION
        assert (notice.text, notice.error, notice.stopped) == (QUOTA_MESSAGE, "quota", False)
        assert events[1][1]["code"] == "quota" and events[1][1]["message"] == QUOTA_MESSAGE
        assert events[1][1]["turn"]["error"] == "quota"

    def test_ask_utcid09_keeps_partial_answer_when_stopped(self, session, team, conversation):
        events = stream_question(session, conversation, team.lan, FIRST_QUESTION, stop_after=2)

        answer = list_turns(session)[-1]
        assert (answer.role, answer.stopped, answer.error) == ("assistant", True, None)
        assert answer.text == events[1][1]["text"].strip() != ""

    def test_ask_utcid10_returns_provider_error_when_not_streaming(self, session, team, conversation):
        result = ask_question(session, conversation, team.lan, "Chạy thử [fake-error]")

        question, notice = list_turns(session)
        assert set(result) == {"user", "error", "turn"}
        assert result["user"] == describe_question(question)
        assert result["error"] == {"code": "quota", "message": QUOTA_MESSAGE}
        assert (result["turn"]["id"], result["turn"]["error"]) == (notice.id, "quota")
