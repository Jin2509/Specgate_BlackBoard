# Runs the Lab 2 unit cases of BuildBrief by calling board.build_brief directly.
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
    def test_utcid01_sorts_items_into_sections(self, session, team):
        create_item(session, team, decision="decided")
        create_item(session, team, decision="rejected")
        create_item(session, team)
        create_item(session, team, kind="note")

        brief = board.build_brief(session, team.workspace)

        first = brief["decided"][0]
        assert list_numbers(brief) == {"decided": [1], "rejected": [2], "discussing": [3], "notes": [4]}
        assert (first["reason"], first["authorName"], first["deciderName"]) == ("Đủ nhanh cho đồ án", "Long", "Lan")
        assert brief["memberCount"] == 2

    def test_utcid02_is_empty_for_empty_board(self, session, team):
        assert list_numbers(board.build_brief(session, team.workspace)) == {section: [] for section in SECTIONS}

    def test_utcid03_counts_finished_tasks_of_decided_idea(self, session, team):
        create_item(session, team, decision="decided")
        session.add_all(m.Task(workspace_id=team.workspace.id, number=number, body="Việc", status=status,
                               created_by=team.lan.id, idea_number=1) for number, status in ((1, "done"), (2, "todo")))
        session.flush()

        progress = board.build_brief(session, team.workspace)["decided"][0]["progress"]

        assert (progress["done"], progress["total"]) == (1, 2)

    def test_utcid04_leaves_reason_empty_for_written_decision(self, session, team):
        board.write_decision(session, team.workspace, team.lan, role="owner", body="Dùng SQLite", reason=None)

        decided = board.build_brief(session, team.workspace)["decided"][0]

        assert (decided["reason"], decided["deciderName"]) == (None, "Lan")

    def test_utcid05_lists_reopened_idea_as_discussed(self, session, team):
        item = create_item(session, team, decision="decided")
        board.reopen(session, item, team.lan, "Có số liệu mới", role="owner")

        brief = board.build_brief(session, team.workspace)

        assert list_numbers(brief)["discussing"] == [1]
        assert brief["discussing"][0]["reason"] is None

    def test_utcid06_ignores_ideas_of_another_workspace(self, session, team):
        other = create_shared_workspace(session, team.lan, "Nhóm khác")
        board.add_item(session, other, kind="idea", body="Ý khác", by_kind="human", by_id=team.lan.id)

        assert board.build_brief(session, team.workspace)["discussing"] == []
