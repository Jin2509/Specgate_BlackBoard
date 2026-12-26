# Runs the Lab 2 unit cases of run by calling it directly.
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import board, commands
from app.ws import models as m
from app.ws.routers.private_highlights import quote_cards

from unit_case_data import AGENT_WORDS, MODEL, Team, create_message, create_private_highlight


@pytest.fixture()
def board_with_two_items(session, team) -> None:
    create_idea(session, team, "Ý đầu tiên")
    create_idea(session, team, "Ý thứ hai")


def create_idea(session: Session, team: Team, body: str) -> m.BoardItem:
    return board.add_item(session, team.workspace, kind="idea", body=body, by_kind="human", by_id=team.lan.id)


def run_message(session: Session, team: Team, message: m.Message, reply_to: m.Message | None = None) -> list[str]:
    """Run the message for its sender and return what the system replies."""
    sender, role = (team.lan, "owner") if message.sender_id == team.lan.id else (team.long, "member")
    outcome = commands.run(session, team.workspace, team.channel, sender, role, message, reply_to)
    return [reply_text for reply_text, _, _ in outcome.replies]


def run_command(session: Session, team: Team, text: str) -> list[str]:
    return run_message(session, team, create_message(session, team.workspace, team.long, text))


def run_owner_command(session: Session, team: Team, text: str) -> list[str]:
    return run_message(session, team, create_message(session, team.workspace, team.lan, text))


def create_message_with_card(session: Session, team: Team, words: str, **fields: object) -> m.Message:
    """Save a message of Lan carrying the card of one highlight of her agent."""
    message = create_message(session, team.workspace, team.lan, words)
    highlight = create_private_highlight(session, team.lan, **fields)
    message.cards = quote_cards(session, team.lan, team.workspace, [highlight])
    session.commit()
    return message


def pin(session: Session, team: Team, reply_to: m.Message, pin_part: str | None = None) -> m.BoardItem:
    """Pin as Long and return the idea that was added."""
    command = create_message(session, team.workspace, team.long, "/pin")
    commands.run(session, team.workspace, team.channel, team.long, "member", command, reply_to, pin_part=pin_part)
    return list_items(session)[-1]


def describe_pin(item: m.BoardItem) -> tuple:
    return (item.body, item.created_by_kind, item.created_by_id, item.created_by_model, item.author_label)


def list_items(session: Session) -> list[m.BoardItem]:
    return list(session.scalars(select(m.BoardItem).order_by(m.BoardItem.number)))


def check_text_that_adds_no_item(session, team, text, replies):
    assert run_command(session, team, text) == replies
    assert len(list_items(session)) == 2


@pytest.mark.usefixtures("board_with_two_items")
class TestRun:
    def test_run_utcid01_adds_idea_to_discussing_column(self, session, team):
        replies = run_command(session, team, "/idea Dùng SQLite cho bản demo")

        item = list_items(session)[-1]
        assert (item.number, item.kind, item.status, item.created_by_id) == (3, "idea", "discussing", team.long.id)
        assert replies == ["Đã thêm #3 vào cột Đang bàn: Dùng SQLite cho bản demo"]

    def test_run_utcid02_adds_note_outside_columns(self, session, team):
        replies = run_command(session, team, "/note Họp nhóm lúc 9h thứ Hai")

        item = list_items(session)[-1]
        assert (item.number, item.kind, item.status) == (3, "note", None)
        assert replies == ["Đã thêm #3 vào mục ghi chú: Họp nhóm lúc 9h thứ Hai"]

    def test_run_utcid03_adds_nothing_without_content(self, session, team):
        check_text_that_adds_no_item(session, team, "/idea", ["Cách dùng: /idea <nội dung>."])

    def test_run_utcid04_ignores_command_after_other_words(self, session, team):
        check_text_that_adds_no_item(session, team, "Mình nghĩ /idea Dùng SQLite", [])

    def test_run_utcid05_refuses_unknown_command(self, session, team):
        check_text_that_adds_no_item(
            session,
            team,
            "/ideas Dùng SQLite",
            ["Không có lệnh /ideas. Gõ /help để xem danh sách lệnh."])


class TestRunOtherCommands:
    def test_run_utcid06_owner_decides_idea(self, session, team):
        idea = create_idea(session, team, "Dùng SQLite cho bản demo")

        replies = run_owner_command(session, team, "/decide #1 chốt Nhẹ, dễ cài")

        assert idea.status == "decided"
        assert replies == ["Lan đã chốt ý #1: Dùng SQLite cho bản demo. Lý do: Nhẹ, dễ cài"]

    def test_run_utcid07_member_cannot_decide(self, session, team):
        idea = create_idea(session, team, "Dùng SQLite cho bản demo")

        assert run_command(session, team, "/decide 1 chốt Nhẹ") == [
            "Chỉ chủ workspace dùng được /decide: việc chốt hoặc loại ý là quyền của chủ workspace."]
        assert idea.status == "discussing"

    def test_run_utcid08_pins_replied_message_under_its_author(self, session, team):
        pinned = create_message(session, team.workspace, team.lan, "Nên chạy thêm 40 tác vụ")

        replies = run_message(session, team, create_message(session, team.workspace, team.long, "/pin"), pinned)

        assert [(item.number, item.created_by_id) for item in list_items(session)] == [(1, team.lan.id)]
        assert replies == ["Đã thêm #1 vào cột Đang bàn: Nên chạy thêm 40 tác vụ"]

    def test_run_utcid09_owner_assigns_task(self, session, team):
        replies = run_owner_command(session, team, "/task @Long Dựng khung báo cáo")

        task = session.scalars(select(m.Task)).one()
        assert (task.number, task.assignee_id, task.body) == (1, team.long.id, "Dựng khung báo cáo")
        assert replies == ["Lan đã giao việc 1 cho Long: Dựng khung báo cáo."]

    def test_run_utcid10_owner_builds_brief(self, session, team):
        message = create_message(session, team.workspace, team.lan, "/brief")

        outcome = commands.run(session, team.workspace, team.channel, team.lan, "owner", message, None)

        reply_text, attachment, _ = outcome.replies[0]
        assert reply_text.startswith("Đã dựng bản tổng hợp từ bảng ý tưởng.")
        assert attachment["type"] == "brief"

    def test_run_utcid11_pins_card_under_the_agent_that_said_it(self, session, team):
        message = create_message_with_card(session, team, "")

        item = pin(session, team, message)

        assert describe_pin(item) == (AGENT_WORDS, "agent", team.lan.id, MODEL, "Claude của Lan")
        assert (item.source_message_id, item.source_channel_id, item.parts) == (message.id, team.channel.id, None)

    def test_run_utcid12_pins_words_and_card_as_two_voices(self, session, team):
        message = create_message_with_card(session, team, "Mình thấy ổn")

        item = pin(session, team, message, "both")

        assert item.parts == [{"speaker": "Lan", "text": "Mình thấy ổn"},
                              {"speaker": "Claude của Lan nói", "text": AGENT_WORDS}]
        assert item.body == f'Lan: "Mình thấy ổn"\nClaude của Lan nói: "{AGENT_WORDS}"'
        assert (item.created_by_kind, item.created_by_id, item.author_label) == (
            "human", team.lan.id, "Lan và Claude của Lan")

    def test_run_utcid13_refuses_to_pin_message_of_the_system(self, session, team):
        notice = create_message(session, team.workspace, None, "Các lệnh:")

        replies = run_message(session, team, create_message(session, team.workspace, team.long, "/pin"), notice)

        assert replies == ["Không ghim được tin của hệ thống."]
        assert list_items(session) == []
