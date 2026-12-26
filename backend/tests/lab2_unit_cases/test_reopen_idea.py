# Runs the Lab 2 unit cases of ReopenIdea by calling board.reopen directly.
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import board
from app.ws import models as m

from unit_case_data import Team, expect_api_error

OLD_REASON = "Đủ nhanh cho đồ án"
NEW_REASON = "Có số liệu mới"
NOT_CLOSED = "Chỉ đưa về Đang bàn được ý đã chốt hoặc đã loại."


def create_item(session: Session, team: Team, *, kind: str = "idea", decision: str | None = "decided") -> m.BoardItem:
    item = board.add_item(session, team.workspace, kind=kind, body="Dùng SQLite", by_kind="human", by_id=team.long.id)
    if decision:
        board.decide(session, item, team.lan, decision, OLD_REASON, role="owner")
    return item


def create_linked_task(session: Session, team: Team, status: str) -> None:
    session.add(m.Task(workspace_id=team.workspace.id, number=1, body="Dựng khung báo cáo", status=status,
                       created_by=team.lan.id, idea_number=1))
    session.flush()


def reopen(session: Session, team: Team, item: m.BoardItem, reason: str = NEW_REASON) -> m.BoardItem:
    return board.reopen(session, item, team.lan, reason, role="owner")


class TestReopenIdea:
    @pytest.mark.parametrize("decision", [
        pytest.param("decided", id="utcid01-decided"),
        pytest.param("rejected", id="utcid02-rejected"),
    ])
    def test_closed_idea_returns_to_discussion_and_keeps_history(self, session, team, decision):
        item = reopen(session, team, create_item(session, team, decision=decision))

        history = session.scalars(select(m.IdeaReopening)).one()
        assert (item.status, item.reason, item.decided_by, item.decided_at) == ("discussing", None, None, None)
        assert (history.previous_status, history.previous_reason, history.reason) == (decision, OLD_REASON, NEW_REASON)

    def test_utcid03_refuses_member(self, session, team):
        item = create_item(session, team)

        with expect_api_error(403, "FORBIDDEN", "Chỉ chủ workspace đưa ý về Đang bàn."):
            board.reopen(session, item, team.long, NEW_REASON, role="member")

    def test_utcid04_refuses_idea_still_discussed(self, session, team):
        with expect_api_error(409, "INVALID_TRANSITION", NOT_CLOSED):
            reopen(session, team, create_item(session, team, decision=None))

    def test_utcid05_refuses_note(self, session, team):
        with expect_api_error(409, "INVALID_TRANSITION", NOT_CLOSED):
            reopen(session, team, create_item(session, team, kind="note", decision=None))

    def test_utcid06_refuses_blank_reason(self, session, team):
        with expect_api_error(400, "REASON_REQUIRED", "Đưa ý về Đang bàn phải có lý do."):
            reopen(session, team, create_item(session, team), "   ")

    def test_utcid07_refuses_idea_with_unfinished_task(self, session, team):
        item = create_item(session, team)
        create_linked_task(session, team, "todo")

        with expect_api_error(409, "IDEA_HAS_OPEN_TASKS",
                              "Ý #1 còn việc chưa xong (việc 1). Hoàn thành hoặc xóa các việc đó trước."):
            reopen(session, team, item)

    def test_utcid08_reopens_idea_whose_task_is_done(self, session, team):
        item = create_item(session, team)
        create_linked_task(session, team, "done")

        assert reopen(session, team, item).status == "discussing"
