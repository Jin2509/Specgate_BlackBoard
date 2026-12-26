# Runs the Lab 2 unit cases of SendChannelMessage by calling post_message directly.
import asyncio

from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers.channels import Post, post_message

from unit_case_data import (
    AGENT_WORDS,
    Team,
    create_key,
    create_message,
    create_private_highlight,
    create_shared_workspace,
    expect_api_error,
    expect_invalid_field,
)


def send(session: Session, team: Team, sender: m.User, body: Post, channel: str = "chung") -> list[dict]:
    return asyncio.run(post_message(team.workspace.id, channel, body, sender, session))["messages"]


class TestSendChannelMessage:
    def test_utcid01_saves_message_without_outer_spaces(self, session, team):
        messages = send(session, team, team.long, Post(text="  Mình đề xuất dùng SQLite  "))

        assert [(message["senderId"], message["text"]) for message in messages] == [
            (team.long.id, "Mình đề xuất dùng SQLite")]

    def test_utcid02_marks_member_name_as_mention(self, session, team):
        messages = send(session, team, team.long, Post(text="@Lan xem giúp mình"))

        assert messages[0]["body"] == [{"t": "mention", "v": "Lan"}, {"t": "text", "v": " xem giúp mình"}]

    def test_utcid03_answers_help_with_command_list(self, session, team):
        messages = send(session, team, team.long, Post(text="/help"))

        assert [message["senderKind"] for message in messages] == ["human", "system"]
        assert messages[1]["text"].startswith("Các lệnh:")

    def test_utcid04_refuses_blank_message(self, session, team):
        with expect_api_error(400, "EMPTY", "Tin nhắn đang trống."):
            send(session, team, team.long, Post(text="   "))

    def test_utcid05_saves_message_of_20000_characters(self, session, team):
        messages = send(session, team, team.long, Post(text="x" * 20_000))

        assert messages[0]["text"] == "x" * 20_000

    def test_utcid06_refuses_message_of_20001_characters(self):
        with expect_invalid_field("text", "string_too_long"):
            Post(text="x" * 20_001)

    def test_utcid07_refuses_outsider(self, session, team):
        with expect_api_error(403, "NOT_MEMBER", "Bạn chưa là thành viên của workspace này."):
            send(session, team, team.ha, Post(text="Chào nhóm"))

    def test_utcid08_refuses_reply_to_message_of_another_workspace(self, session, team):
        other = create_shared_workspace(session, team.long, "Nhóm khác")
        foreign_message = create_message(session, other, team.long, "Tin T9")

        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy tin đang trả lời."):
            send(session, team, team.long, Post(text="Chào nhóm", replyToId=foreign_message.id))

    def test_utcid09_refuses_unknown_channel(self, session, team):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy kênh."):
            send(session, team, team.long, Post(text="Chào nhóm"), channel="khong-co")

    def test_utcid10_sends_highlight_as_quote_without_running_command(self, session, team):
        highlight = create_private_highlight(session, team.lan)

        messages = send(session, team, team.lan, Post(text="/idea xem giúp mình", quoteIds=[highlight.id]))

        assert [message["text"] for message in messages] == ["/idea xem giúp mình"]
        assert [(card["speaker"], card["text"]) for card in messages[0]["cards"]] == [("Claude của Lan", AGENT_WORDS)]
        assert session.query(m.BoardItem).count() == 0

    def test_utcid11_asks_before_sending_same_highlight_again(self, session, team):
        highlight = create_private_highlight(session, team.lan)
        send(session, team, team.lan, Post(quoteIds=[highlight.id]))

        with expect_api_error(409, "ALREADY_SENT",
                              "Bạn đã gửi highlight này vào #chung trước đó. Gửi lại lần nữa?"):
            send(session, team, team.lan, Post(text="xem", quoteIds=[highlight.id]))

    def test_utcid12_asks_which_part_to_pin(self, session, team):
        highlight = create_private_highlight(session, team.lan)
        quoted = send(session, team, team.lan, Post(text="Mọi người xem nhé", quoteIds=[highlight.id]))[0]

        with expect_api_error(409, "PIN_CHOICE",
                              "Tin này có cả lời của người gửi lẫn thẻ trích dẫn. Chọn phần cần ghim."):
            send(session, team, team.long, Post(text="/pin", replyToId=quoted["id"]))

    def test_utcid13_adds_agent_summary_of_channel(self, session, team):
        create_key(session, team.lan)
        create_message(session, team.workspace, team.long, "Mình đề xuất dùng SQLite")

        messages = send(session, team, team.lan, Post(text="/summarize"))

        assert [message["senderKind"] for message in messages] == ["human", "agent"]
        assert messages[1]["text"]

    def test_utcid14_asks_before_sending_words_read_from_another_team(self, session, team):
        other = create_shared_workspace(session, team.lan, "Nhóm khác")
        highlight = create_private_highlight(session, team.lan, context_workspace_ids=[other.id])

        with expect_api_error(409, "OTHER_CONTEXT",
                              "Đoạn này có thể chứa thông tin của nhóm Nhóm khác. Vẫn gửi sang nhóm này?"):
            send(session, team, team.lan, Post(text="xem", quoteIds=[highlight.id]))
