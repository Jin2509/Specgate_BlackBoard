# Runs the Lab 2 unit cases of CreateTask by calling tasks.create_task directly.
from datetime import timedelta

from sqlalchemy.orm import Session

from app.ws import board, tasks
from app.ws import models as m
from app.ws import service as sv

from unit_case_data import Team, expect_api_error

BODY = "Dựng khung báo cáo"


def create(session: Session, team: Team, creator: m.User, body: str = BODY, **fields: object) -> m.Task:
    actor = sv.membership_of(session, team.workspace.id, creator.id)
    return tasks.create_task(session, team.workspace, actor, body, fields.pop("assignee_id", None), **fields)


def create_idea(session: Session, team: Team) -> m.BoardItem:
    return board.add_item(session, team.workspace, kind="idea", body="Dùng SQLite", by_kind="human", by_id=team.long.id)


class TestCreateTask:
    def test_utcid01_adds_unassigned_task_and_its_notice(self, session, team):
        task = create(session, team, team.lan)

        assert (task.number, task.status, task.assignee_id) == (1, "todo", None)
        assert tasks.created_text(session, team.workspace, task) == (
            "Lan đã thêm việc 1: Dựng khung báo cáo. Việc này chưa có người phụ trách.")

    def test_utcid02_assigns_task_to_member(self, session, team):
        task = create(session, team, team.lan, assignee_id=team.long.id)

        assert (task.status, task.assignee_id) == ("todo", team.long.id)

    def test_utcid03_links_task_to_decided_idea(self, session, team):
        board.decide(session, create_idea(session, team), team.lan, "decided", "Nhẹ", role="owner")

        assert create(session, team, team.lan, idea_number=1).idea_number == 1

    def test_utcid04_refuses_member(self, session, team):
        with expect_api_error(403, "FORBIDDEN", "Chỉ chủ workspace được thêm việc."):
            create(session, team, team.long)

    def test_utcid05_refuses_locked_board(self, session, team):
        team.workspace.tasks_locked = True

        with expect_api_error(409, "TASKS_LOCKED", "Bảng phân công đang khóa. Chờ chủ workspace mở khóa."):
            create(session, team, team.lan)

    def test_utcid06_refuses_blank_description(self, session, team):
        with expect_api_error(400, "EMPTY", "Mô tả việc đang trống."):
            create(session, team, team.lan, "   ")

    def test_utcid07_keeps_description_of_200_characters(self, session, team):
        assert create(session, team, team.lan, "v" * 200).body == "v" * 200

    def test_utcid08_refuses_description_of_201_characters(self, session, team):
        with expect_api_error(400, "TOO_LONG", "Mô tả việc tối đa 200 ký tự."):
            create(session, team, team.lan, "v" * 201)

    def test_utcid09_refuses_deadline_in_the_past(self, session, team):
        with expect_api_error(400, "DUE_IN_PAST", "Hạn chót phải ở sau thời điểm hiện tại."):
            create(session, team, team.lan, due_at=m.now() - timedelta(minutes=1))

    def test_utcid10_refuses_assignee_outside_workspace(self, session, team):
        with expect_api_error(404, "NOT_FOUND", "Người này không còn là thành viên của workspace."):
            create(session, team, team.lan, assignee_id=team.ha.id)

    def test_utcid11_refuses_idea_not_decided(self, session, team):
        create_idea(session, team)

        with expect_api_error(409, "IDEA_NOT_DECIDED", "Chỉ tạo việc từ ý đã chốt; #1 chưa phải ý đã chốt."):
            create(session, team, team.lan, idea_number=1)

    def test_utcid12_adds_task_on_third_level(self, session, team):
        create(session, team, team.lan)
        parent = create(session, team, team.lan, parent_number=1)

        assert create(session, team, team.lan, parent_number=2).parent_id == parent.id

    def test_utcid13_refuses_task_on_fourth_level(self, session, team):
        create(session, team, team.lan)
        create(session, team, team.lan, parent_number=1)
        create(session, team, team.lan, parent_number=2)

        with expect_api_error(400, "TOO_DEEP", "Bảng phân công chỉ chia tối đa 3 cấp việc."):
            create(session, team, team.lan, parent_number=3)

    def test_utcid14_refuses_locked_parent(self, session, team):
        create(session, team, team.lan).locked = True

        with expect_api_error(409, "TASK_LOCKED", "Việc 1 đang khóa. Chờ chủ workspace mở khóa."):
            create(session, team, team.lan, parent_number=1)
