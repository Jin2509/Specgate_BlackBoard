# Runs the Lab 2 unit cases of CreateAgentHighlight by calling add_highlight directly.
from dataclasses import dataclass

import pytest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers.channels import NewHighlight, Segment, add_highlight
from app.ws.routers.private_highlights import quote_cards

from unit_case_data import Team, create_channel, create_message, create_private_highlight, expect_api_error

LONG_TEXT = "Nên dùng SQLite. Postgres để sau."
LAN_TEXT = "Mình thấy ổn."


@dataclass(frozen=True)
class ChannelMessages:
    from_long: m.Message
    from_lan: m.Message
    from_system: m.Message


@pytest.fixture()
def messages(session, team) -> ChannelMessages:
    return ChannelMessages(create_message(session, team.workspace, team.long, LONG_TEXT),
                           create_message(session, team.workspace, team.lan, LAN_TEXT),
                           create_message(session, team.workspace, None, "Các lệnh:"))


def highlight(session: Session, team: Team, *passages: tuple[m.Message, str]) -> dict:
    segments = [Segment(messageId=message.id, text=text) for message, text in passages]
    return add_highlight(team.workspace.id, "chung", NewHighlight(segments=segments, label="important"),
                         team.lan, session)


def highlight_part(session: Session, team: Team, message: m.Message, text: str, **fields: object) -> dict:
    """Highlight as Long, who may pick words from the messages of Lan, and return the saved passage."""
    segment = Segment(messageId=message.id, text=text, **fields)
    saved = add_highlight(team.workspace.id, "chung", NewHighlight(segments=[segment], label="important"),
                          team.long, session)
    return saved["segments"][0]


def create_card_message(session: Session, team: Team, **fields: object) -> m.Message:
    """Save a message of Lan that holds nothing but the card of one private highlight."""
    message = create_message(session, team.workspace, team.lan, "")
    private_highlight = create_private_highlight(session, team.lan, **fields)
    message.cards = quote_cards(session, team.lan, team.workspace, [private_highlight])
    session.commit()
    return message


def count_highlights(session: Session) -> int:
    return session.scalar(select(func.count()).select_from(m.Highlight))


class TestCreateAgentHighlight:
    def test_utcid01_saves_whole_message_with_its_speaker(self, session, team, messages):
        saved = highlight(session, team, (messages.from_long, LONG_TEXT))

        assert (saved["text"], saved["speaker"], saved["author"]["userId"]) == (LONG_TEXT, "Long", team.long.id)

    def test_utcid02_skips_own_message_and_keeps_the_other(self, session, team, messages):
        saved = highlight(session, team, (messages.from_lan, LAN_TEXT), (messages.from_long, "Postgres để sau."))

        assert (saved["text"], saved["speaker"]) == ("Postgres để sau.", "Long")
        assert saved["skippedMessageIds"] == [messages.from_lan.id]

    def test_utcid03_refuses_changed_words(self, session, team, messages):
        with expect_api_error(400, "TEXT_CHANGED",
                              "Đoạn bôi đen không khớp với tin của Long. Bôi đen lại rồi lưu."):
            highlight(session, team, (messages.from_long, "Nên dùng MySQL."))

    def test_utcid04_refuses_only_own_message(self, session, team, messages):
        with expect_api_error(400, "OWN_MESSAGE", "Agent đã tự đọc tin của bạn, không cần highlight."):
            highlight(session, team, (messages.from_lan, LAN_TEXT))

    def test_utcid05_refuses_system_message(self, session, team, messages):
        with expect_api_error(400, "SYSTEM_MESSAGE", "Không highlight được tin của hệ thống."):
            highlight(session, team, (messages.from_system, "Các lệnh:"))

    def test_utcid06_refuses_message_of_another_channel(self, session, team):
        other_channel = create_channel(session, team.workspace, "ky-thuat")
        message = create_message(session, team.workspace, team.long, "Tin K1", other_channel)

        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy tin nhắn."):
            highlight(session, team, (message, "Tin K1"))

    def test_utcid07_saves_thirtieth_highlight(self, session, team, messages):
        for _ in range(29):
            highlight(session, team, (messages.from_long, "Nên dùng SQLite."))

        highlight(session, team, (messages.from_long, "Nên dùng SQLite."))

        assert count_highlights(session) == 30

    def test_utcid08_refuses_thirty_first_highlight(self, session, team, messages):
        for _ in range(30):
            highlight(session, team, (messages.from_long, "Nên dùng SQLite."))

        with expect_api_error(409, "HIGHLIGHT_LIMIT", "Bạn đã có 30 highlight cho agent ở workspace này. "
                                                      "Bỏ bớt highlight cũ rồi thêm highlight mới."):
            highlight(session, team, (messages.from_long, "Nên dùng SQLite."))
        assert count_highlights(session) == 30

    def test_utcid09_leaves_out_blank_passage(self, session, team, messages):
        other_message = create_message(session, team.workspace, team.long, "Mình làm phần này.")

        saved = highlight(session, team, (other_message, "   "), (messages.from_long, "Postgres để sau."))

        assert [segment["text"] for segment in saved["segments"]] == ["Postgres để sau."]

    def test_utcid10_credits_agent_for_words_of_quote_card(self, session, team):
        passage = highlight_part(session, team, create_card_message(session, team), "chạy thêm 40 tác vụ", part=0)

        assert passage["speaker"].startswith("Claude của Lan")
