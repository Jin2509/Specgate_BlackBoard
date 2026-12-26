# Runs the Lab 2 unit cases of build_brief by calling it directly.
import pytest
from sqlalchemy.orm import Session

from app.ws import board
from app.ws import models as m

from unit_case_data import Team, create_shared_workspace

SECTIONS = ("decided", "rejected", "discussing", "notes")


def create_item(session: Session, team: Team, *, kind: str = "idea", decision: str | None = None) -> m.BoardItem:
    item = board.add_item(session, team.workspace, kind=kind, body="Dùng SQLite", by_kind="human", by_id=team.long.id)
    if decision:
        board.decide(session, item, team.lan, decision, "Đủ nhanh cho đồ án", role="owner")
    return item


def list_numbers(brief: dict) -> dict[str, list[int]]:
    return {section: [row["number"] for row in brief[section]] for section in SECTIONS}


class TestBuildBrief:
    def test_build_brief_utcid01_sorts_items_into_sections(self, session, team):
        create_item(session, team, decision="decided")
        create_item(session, team, decision="rejected")
        create_item(session, team)
        create_item(session, team, kind="note")

        brief = board.build_brief(session, team.workspace)

        first = brief["decided"][0]
        assert list_numbers(brief) == {"decided": [1], "rejected": [2], "discussing": [3], "notes": [4]}
        assert (first["reason"], first["authorName"], first["deciderName"]) == ("Đủ nhanh cho đồ án", "Long", "Lan")
        assert brief["memberCount"] == 2

    def test_build_brief_utcid02_is_empty_for_empty_board(self, session, team):
        assert list_numbers(board.build_brief(session, team.workspace)) == {section: [] for section in SECTIONS}

    def test_build_brief_utcid03_counts_finished_tasks_of_decided_idea(self, session, team):
        create_item(session, team, decision="decided")
        session.add_all(m.Task(workspace_id=team.workspace.id, number=number, body="Việc", status=status,
                               created_by=team.lan.id, idea_number=1) for number, status in ((1, "done"), (2, "todo")))
        session.flush()

        progress = board.build_brief(session, team.workspace)["decided"][0]["progress"]

        assert (progress["done"], progress["total"]) == (1, 2)

    def test_build_brief_utcid04_ignores_ideas_of_another_workspace(self, session, team):
        other = create_shared_workspace(session, team.lan, "Nhóm khác")
        board.add_item(session, other, kind="idea", body="Ý khác", by_kind="human", by_id=team.lan.id)

        assert board.build_brief(session, team.workspace)["discussing"] == []

    @pytest.mark.xfail(strict=True, reason="BR-52: sub-tasks of an idea's task are left out of its progress")
    def test_build_brief_utcid05_counts_sub_tasks_of_the_idea(self, session, team):
        create_item(session, team, decision="decided")
        parent = m.Task(workspace_id=team.workspace.id, number=1, body="Việc", status="done", created_by=team.lan.id,
                        idea_number=1)
        session.add(parent)
        session.flush()
        session.add(m.Task(workspace_id=team.workspace.id, number=2, body="Việc con", status="todo",
                           created_by=team.lan.id, parent_id=parent.id))
        session.flush()

        progress = board.build_brief(session, team.workspace)["decided"][0]["progress"]

        assert (progress["done"], progress["total"]) == (1, 2)
