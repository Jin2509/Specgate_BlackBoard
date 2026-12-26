# Runs the Lab 2 unit cases of claim_task by calling it directly.
import pytest
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws import service as sv
from app.ws import tasks

from unit_case_data import Team, expect_api_error


@pytest.fixture()
def task(session, team) -> m.Task:
    """Save task 1, which nobody holds yet."""
    unassigned = m.Task(workspace_id=team.workspace.id, number=1, body="Dựng khung báo cáo", status="todo",
                        created_by=team.lan.id)
    session.add(unassigned)
    session.commit()
    return unassigned


def claim(session: Session, team: Team, task: m.Task) -> m.Task:
    return tasks.claim_task(team.workspace, sv.membership_of(session, team.workspace.id, team.long.id), task)


class TestClaimTask:
    def test_claim_task_utcid01_starts_task_and_writes_notice(self, session, team, task):
        claimed = claim(session, team, task)

        actor = sv.membership_of(session, team.workspace.id, team.long.id)
        assert (claimed.assignee_id, claimed.status) == (team.long.id, "doing")
        assert tasks.assigned_text(session, team.workspace, claimed, actor) == (
            "Long đã nhận việc 1: Dựng khung báo cáo.")

    def test_claim_task_utcid02_refuses_task_somebody_holds(self, session, team, task):
        task.assignee_id = team.lan.id

        with expect_api_error(409, "TASK_TAKEN", "Việc 1 đã có người phụ trách."):
            claim(session, team, task)

    def test_claim_task_utcid03_refuses_finished_task(self, session, team, task):
        task.status = "done"

        with expect_api_error(409, "TASK_DONE", "Việc 1 đã xong."):
            claim(session, team, task)

    def test_claim_task_utcid04_refuses_locked_board(self, session, team, task):
        team.workspace.tasks_locked = True

        with expect_api_error(409, "TASKS_LOCKED", "Bảng phân công đang khóa. Chờ chủ workspace mở khóa."):
            claim(session, team, task)

    def test_claim_task_utcid05_refuses_locked_task(self, session, team, task):
        task.locked = True

        with expect_api_error(409, "TASK_LOCKED", "Việc 1 đang khóa. Chờ chủ workspace mở khóa."):
            claim(session, team, task)
