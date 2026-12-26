# Runs the Lab 2 unit cases of UpdateTaskStatus by calling tasks.update_status directly.
import pytest
from sqlalchemy.orm import Session

from app.ws import board, tasks
from app.ws import models as m
from app.ws import service as sv

from unit_case_data import Team, create_member, expect_api_error


@pytest.fixture()
def task(session, team) -> m.Task:
    """Save task 1 assigned to Long, in a workspace Ha has joined too."""
    create_member(session, team.workspace, team.ha, color=2)
    assigned = m.Task(workspace_id=team.workspace.id, number=1, body="Dựng khung báo cáo", status="todo",
                      assignee_id=team.long.id, created_by=team.lan.id)
    session.add(assigned)
    session.commit()
    return assigned


def update(session: Session, team: Team, task: m.Task, user: m.User, status: str) -> m.Task:
    actor = sv.membership_of(session, team.workspace.id, user.id)
    return tasks.update_status(session, team.workspace, actor, task, status)


class TestUpdateTaskStatus:
    def test_utcid01_assignee_finishes_task(self, session, team, task):
        updated = update(session, team, task, team.long, "done")

        assert updated.status == "done"
        assert updated.done_at is not None

    def test_utcid02_owner_starts_task(self, session, team, task):
        assert update(session, team, task, team.lan, "doing").status == "doing"

    def test_utcid03_assignee_takes_finished_task_back(self, session, team, task):
        task.status, task.done_at = "done", m.now()

        updated = update(session, team, task, team.long, "doing")

        assert (updated.status, updated.done_at) == ("doing", None)

    def test_utcid04_assignee_reports_progress_on_locked_board(self, session, team, task):
        team.workspace.tasks_locked = True

        assert update(session, team, task, team.long, "doing").status == "doing"

    def test_utcid05_refuses_other_member(self, session, team, task):
        with expect_api_error(403, "FORBIDDEN", "Chỉ chủ workspace được đổi trạng thái việc của người khác."):
            update(session, team, task, team.ha, "done")

    def test_utcid06_refuses_owner_on_locked_board(self, session, team, task):
        team.workspace.tasks_locked = True

        with expect_api_error(409, "TASKS_LOCKED", "Bảng phân công đang khóa. Chờ chủ workspace mở khóa."):
            update(session, team, task, team.lan, "done")

    def test_utcid07_refuses_unknown_status(self, session, team, task):
        with expect_api_error(400, "VALIDATION_ERROR", "Trạng thái phải là cần làm, đang làm hoặc xong."):
            update(session, team, task, team.lan, "paused")

    def test_utcid08_refuses_to_restart_work_of_reopened_idea(self, session, team, task):
        idea = board.add_item(session, team.workspace, kind="idea", body="Dùng SQLite", by_kind="human",
                              by_id=team.long.id)
        board.decide(session, idea, team.lan, "decided", "Nhẹ", role="owner")
        task.idea_number, task.status = idea.number, "done"
        session.flush()
        board.reopen(session, idea, team.lan, "Có số liệu mới", role="owner")

        with expect_api_error(409, "IDEA_NOT_DECIDED",
                              "Ý #1 không còn ở Đã chốt nên không mở thêm việc cho ý này."):
            update(session, team, task, team.lan, "doing")
