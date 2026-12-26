# Runs the Lab 2 unit cases of post_message by calling it directly.
import asyncio

import pytest
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers import channels
from app.ws.routers.channels import CHANNEL_SUMMARY_FRAME, Post, post_message

from unit_case_data import (
    AGENT_WORDS, MODEL, Team, create_key, create_message,
    create_private_highlight, expect_api_error, expect_invalid_field,
)


def send(session: Session, team: Team, sender: m.User, body: Post, channel: str = "chung") -> list[dict]:
    return asyncio.run(post_message(team.workspace.id, channel, body, sender, session))["messages"]


@pytest.fixture()
def agent_calls(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    """Record what the owner's agent is given, and answer with a fixed summary or with what the test sets."""
    calls: list[dict] = []

    async def complete(target: object, model: str, system: str, messages: list[dict], **_: object) -> str:
        calls.append({"model": model, "system": system, "messages": messages})
        return "" if messages[0]["content"].endswith("(trống)") else "## Các ý chính"

    monkeypatch.setattr(channels.pv, "complete", complete)
    return calls


def describe(message: dict) -> tuple:
    return (message["senderKind"], message["senderId"], message["text"], message.get("agentModel"),
            message.get("attachment"))


class TestPostMessage:
    def test_post_message_utcid01_saves_message_without_outer_spaces(self, session, team):
        messages = send(session, team, team.long, Post(text="  Mình đề xuất dùng SQLite  "))

        assert [(message["senderId"], message["text"]) for message in messages] == [
            (team.long.id, "Mình đề xuất dùng SQLite")]

    def test_post_message_utcid02_marks_member_name_as_mention(self, session, team):
        messages = send(session, team, team.long, Post(text="@Lan xem giúp mình"))

        assert messages[0]["body"] == [{"t": "mention", "v": "Lan"}, {"t": "text", "v": " xem giúp mình"}]

    def test_post_message_utcid03_answers_help_with_command_list(self, session, team):
        messages = send(session, team, team.long, Post(text="/help"))

        assert [message["senderKind"] for message in messages] == ["human", "system"]
        assert messages[1]["text"].startswith("Các lệnh:")

    def test_post_message_utcid04_refuses_blank_message(self, session, team):
        with expect_api_error(400, "EMPTY", "Tin nhắn đang trống."):
            send(session, team, team.long, Post(text="   "))

    def test_post_message_utcid05_refuses_message_of_20001_characters(self):
        with expect_invalid_field("text", "string_too_long"):
            Post(text="x" * 20_001)

    def test_post_message_utcid06_refuses_outsider(self, session, team):
        with expect_api_error(403, "NOT_MEMBER", "Bạn chưa là thành viên của workspace này."):
            send(session, team, team.ha, Post(text="Chào nhóm"))

    def test_post_message_utcid07_sends_highlight_as_quote_without_running_command(self, session, team):
        highlight = create_private_highlight(session, team.lan)

        messages = send(session, team, team.lan, Post(text="/idea xem giúp mình", quoteIds=[highlight.id]))

        assert [message["text"] for message in messages] == ["/idea xem giúp mình"]
        assert [(card["speaker"], card["text"]) for card in messages[0]["cards"]] == [("Claude của Lan", AGENT_WORDS)]
        assert session.query(m.BoardItem).count() == 0

    def test_post_message_utcid08_asks_before_sending_same_highlight_again(self, session, team):
        highlight = create_private_highlight(session, team.lan)
        send(session, team, team.lan, Post(quoteIds=[highlight.id]))

        with expect_api_error(409, "ALREADY_SENT",
                              "Bạn đã gửi highlight này vào #chung trước đó. Gửi lại lần nữa?"):
            send(session, team, team.lan, Post(text="xem", quoteIds=[highlight.id]))

    def test_post_message_utcid09_adds_agent_summary_of_channel(self, session, team):
        create_key(session, team.lan)
        create_message(session, team.workspace, team.long, "Mình đề xuất dùng SQLite")

        messages = send(session, team, team.lan, Post(text="/summarize"))

        assert [message["senderKind"] for message in messages] == ["human", "agent"]
        assert messages[1]["text"]

    def test_post_message_utcid10_gives_agent_only_brief_and_what_members_wrote(self, session, team, agent_calls):
        create_key(session, team.lan)
        create_message(session, team.workspace, team.long, "Nên dùng SQLite")
        create_message(session, team.workspace, team.lan, "Đồng ý")
        create_message(session, team.workspace, None, "Thông báo của hệ thống")
        create_message(session, team.workspace, team.long, "Tin đã xóa").deleted_at = m.now()
        old = create_message(session, team.workspace, team.lan, "Bản tóm tắt cũ")
        old.sender_kind, old.attachment = "agent", {"type": "summary"}
        session.commit()

        messages = send(session, team, team.lan, Post(text="/summarize"))

        assert agent_calls == [{
            "model": MODEL,
            "system": 'Bạn là agent riêng của Lan, chủ workspace "Đồ án SpecGate". Đề bài: Chọn đề tài\n'
                      + CHANNEL_SUMMARY_FRAME,
            "messages": [{"role": "user", "content": "Đoạn chat của #chung:\nLong: Nên dùng SQLite\nLan: Đồng ý"}]}]
        assert describe(messages[-1]) == ("agent", team.lan.id, "## Các ý chính", MODEL, {"type": "summary"})
        assert messages[-1]["agentProvider"] == "anthropic"

    def test_post_message_utcid11_keeps_summarize_for_owner(self, session, team, agent_calls):
        messages = send(session, team, team.long, Post(text="/summarize"))

        assert messages[-1]["text"] == (
            "Chỉ chủ workspace dùng được /summarize: việc tóm tắt kênh là quyền của chủ workspace.")
        assert agent_calls == []

    def test_post_message_utcid12_refuses_reply_to_deleted_message(self, session, team):
        source = create_message(session, team.workspace, team.long, "Tin sẽ xóa")
        source.deleted_at = m.now()
        session.commit()

        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy tin đang trả lời."):
            send(session, team, team.lan, Post(text="Đồng ý", replyToId=source.id))
