# Runs the Lab 2 unit cases of AddIdeaByCommand by calling the channel command runner directly.
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import board, commands
from app.ws import models as m

from unit_case_data import Team, create_message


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


def list_items(session: Session) -> list[m.BoardItem]:
    return list(session.scalars(select(m.BoardItem).order_by(m.BoardItem.number)))


@pytest.mark.usefixtures("board_with_two_items")
class TestAddIdeaByCommand:
    def test_utcid01_adds_idea_to_discussing_column(self, session, team):
        replies = run_command(session, team, "/idea Dùng SQLite cho bản demo")

        item = list_items(session)[-1]
        assert (item.number, item.kind, item.status, item.created_by_id) == (3, "idea", "discussing", team.long.id)
        assert replies == ["Đã thêm #3 vào cột Đang bàn: Dùng SQLite cho bản demo"]

    def test_utcid02_adds_note_outside_columns(self, session, team):
        replies = run_command(session, team, "/note Họp nhóm lúc 9h thứ Hai")

        item = list_items(session)[-1]
        assert (item.number, item.kind, item.status) == (3, "note", None)
        assert replies == ["Đã thêm #3 vào mục ghi chú: Họp nhóm lúc 9h thứ Hai"]

    @pytest.mark.parametrize(("text", "replies"), [
        pytest.param("/idea", ["Cách dùng: /idea <nội dung>."], id="utcid03-no-content"),
        pytest.param("/IDEA Dùng SQLite", [], id="utcid04-upper-case"),
        pytest.param("Mình nghĩ /idea Dùng SQLite", [], id="utcid05-command-not-first"),
        pytest.param("/ideas Dùng SQLite", ["Không có lệnh /ideas. Gõ /help để xem danh sách lệnh."],
                     id="utcid06-unknown-command"),
    ])
    def test_text_that_adds_no_item(self, session, team, text, replies):
        assert run_command(session, team, text) == replies
        assert len(list_items(session)) == 2

    @pytest.mark.parametrize(("content", "saved"), [
        pytest.param("Dòng một\nDòng hai", "Dòng một\nDòng hai", id="utcid07-two-lines"),
        pytest.param("x" * 4000, "x" * 4000, id="utcid08-4000-characters"),
        pytest.param("x" * 4001, "x" * 4000, id="utcid09-4001-characters"),
    ])
    def test_idea_content_is_kept_up_to_4000_characters(self, session, team, content, saved):
        run_command(session, team, f"/idea {content}")

        assert list_items(session)[-1].body == saved


class TestAddIdeaByCommandOtherCommands:
    def test_utcid10_owner_decides_idea(self, session, team):
        idea = create_idea(session, team, "Dùng SQLite cho bản demo")

        replies = run_owner_command(session, team, "/decide #1 chốt Nhẹ, dễ cài")

        assert idea.status == "decided"
        assert replies == ["Lan đã chốt ý #1: Dùng SQLite cho bản demo. Lý do: Nhẹ, dễ cài"]

    def test_utcid11_decision_without_reason_changes_nothing(self, session, team):
        idea = create_idea(session, team, "Dùng SQLite cho bản demo")

        assert run_owner_command(session, team, "/decide 1 chốt") == ["Chốt hoặc loại phải có lý do."]
        assert idea.status == "discussing"

    def test_utcid12_member_cannot_decide(self, session, team):
        idea = create_idea(session, team, "Dùng SQLite cho bản demo")

        assert run_command(session, team, "/decide 1 chốt Nhẹ") == [
            "Chỉ chủ workspace dùng được /decide: việc chốt hoặc loại ý là quyền của chủ workspace."]
        assert idea.status == "discussing"

    def test_utcid13_pins_replied_message_under_its_author(self, session, team):
        pinned = create_message(session, team.workspace, team.lan, "Nên chạy thêm 40 tác vụ")

        replies = run_message(session, team, create_message(session, team.workspace, team.long, "/pin"), pinned)

        assert [(item.number, item.created_by_id) for item in list_items(session)] == [(1, team.lan.id)]
        assert replies == ["Đã thêm #1 vào cột Đang bàn: Nên chạy thêm 40 tác vụ"]

    def test_utcid14_owner_assigns_task(self, session, team):
        replies = run_owner_command(session, team, "/task @Long Dựng khung báo cáo")

        task = session.scalars(select(m.Task)).one()
        assert (task.number, task.assignee_id, task.body) == (1, team.long.id, "Dựng khung báo cáo")
        assert replies == ["Lan đã giao việc 1 cho Long: Dựng khung báo cáo."]

    def test_utcid15_owner_builds_brief(self, session, team):
        message = create_message(session, team.workspace, team.lan, "/brief")

        outcome = commands.run(session, team.workspace, team.channel, team.lan, "owner", message, None)

        reply_text, attachment, _ = outcome.replies[0]
        assert reply_text.startswith("Đã dựng bản tổng hợp từ bảng ý tưởng.")
        assert attachment["type"] == "brief"
