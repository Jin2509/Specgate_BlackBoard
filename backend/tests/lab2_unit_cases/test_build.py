# Runs the Lab 2 unit cases of build by calling it directly.
import asyncio
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import board, context
from app.ws import models as m
from app.ws.providers import Target
from app.ws.routers.channels import NewHighlight, Segment, add_highlight

from unit_case_data import API_KEY, MODEL, Team, create_message


def create_own_messages(session: Session, team: Team, count: int) -> None:
    """Save messages of Lan one minute apart, so that their order never depends on the clock."""
    start = m.now() - timedelta(days=1)
    for number in range(1, count + 1):
        create_message(session, team.workspace, team.lan, f"Tin {number}").at = start + timedelta(minutes=number)
    session.commit()


def summarize_old_messages(session: Session, team: Team) -> None:
    asyncio.run(context.run_digest(session, team.lan, team.workspace.id, Target("anthropic", API_KEY), MODEL))


def build(session: Session, team: Team) -> dict:
    return context.build(session, team.lan, team.workspace.id)


def list_own_texts(built: dict) -> list[str]:
    return [entry["text"] for entry in built["timeline"] if entry["kind"] == "own"]


class TestBuild:
    def test_build_utcid01_reads_brief_team_own_messages_and_highlights(self, session, team):
        first = create_message(session, team.workspace, team.long, "Nên dùng SQLite. Postgres để sau.")
        create_message(session, team.workspace, team.long, "Tin Lan không highlight")
        passage = NewHighlight(segments=[Segment(messageId=first.id, text="Postgres để sau.")], label="important")
        add_highlight(team.workspace.id, "chung", passage, team.lan, session)
        create_message(session, team.workspace, team.lan, "Mình thấy ổn").reply_to_id = first.id
        session.commit()

        built = build(session, team)

        own = [entry for entry in built["timeline"] if entry["kind"] == "own"]
        assert built["workspace"]["brief"] == "Chọn đề tài"
        assert {person["user"]["displayName"] for person in built["team"]} == {"Lan", "Long"}
        assert [(entry["text"], entry["replyTo"]["speaker"]) for entry in own] == [("Mình thấy ổn", "Long")]
        assert [entry["segments"][0]["text"] for entry in built["highlights"]] == ["Postgres để sau."]
        assert "Tin Lan không highlight" not in str(built)

    def test_build_utcid02_groups_ideas_by_status(self, session, team):
        for decision in ("decided", "rejected", None):
            item = board.add_item(session, team.workspace, kind="idea", body="Ý", by_kind="human", by_id=team.long.id)
            if decision:
                board.decide(session, item, team.lan, decision, "Lý do", role="owner")

        built = build(session, team)

        numbers = {group: [card["number"] for card in built[group]] for group in ("decided", "rejected", "discussing")}
        assert numbers == {"decided": [1], "rejected": [2], "discussing": [3]}

    def test_build_utcid03_lists_only_unfinished_tasks(self, session, team):
        session.add_all(m.Task(workspace_id=team.workspace.id, number=number, body=status, status=status,
                               created_by=team.lan.id) for number, status in ((1, "done"), (2, "todo")))
        session.commit()

        assert [task["number"] for task in build(session, team)["tasks"]] == [2]

    def test_build_utcid04_sends_newest_50_of_51_messages(self, session, team):
        create_own_messages(session, team, 51)

        built = build(session, team)

        assert (len(list_own_texts(built)), list_own_texts(built)[0]) == (50, "Tin 2")
        assert built["ownMessagesOmitted"] == 1

    def test_build_utcid05_puts_summary_of_5_old_messages_first(self, session, team):
        create_own_messages(session, team, 55)
        summarize_old_messages(session, team)

        built = build(session, team)

        assert (built["timeline"][0]["kind"], built["timeline"][0]["count"]) == ("digest", 5)
        assert list_own_texts(built) == [f"Tin {number}" for number in range(6, 56)]

    def test_build_utcid06_gives_nothing_to_outsider(self, session, team):
        assert context.build(session, team.ha, team.workspace.id) is None

    def test_build_utcid07_gives_nothing_for_personal_workspace(self, session, team):
        personal = session.scalars(select(m.Workspace).where(m.Workspace.kind == "personal",
                                                             m.Workspace.owner_id == team.lan.id)).one()

        assert context.build(session, team.lan, personal.id) is None

    def test_build_utcid08_describes_workspace_board_and_highlights(self, session, team):
        for body, decision in (("Dùng SQLite", "decided"), ("Dùng Postgres", None)):
            item = board.add_item(session, team.workspace, kind="idea", body=body, by_kind="human", by_id=team.long.id)
            if decision:
                board.decide(session, item, team.lan, decision, "Dễ cài", role="owner")
        source = create_message(session, team.workspace, team.long, "Nên dùng SQLite.")
        passage = NewHighlight(segments=[Segment(messageId=source.id, text="Nên dùng SQLite.")], label="important",
                               note="Đọc kỹ")
        saved = add_highlight(team.workspace.id, "chung", passage, team.lan, session)
        items = session.scalars(select(m.BoardItem).order_by(m.BoardItem.number)).all()

        built = build(session, team)

        assert built["workspace"] == {"id": team.workspace.id, "name": "Đồ án SpecGate", "brief": "Chọn đề tài"}
        assert (built["myName"], built["myTeamRole"], built["highlightLimit"]) == ("Lan", None, 30)
        assert built["decided"] == [{"id": items[0].id, "number": 1, "body": "Dùng SQLite", "reason": "Dễ cài",
                                     "deciderName": "Lan"}]
        assert built["discussing"] == [{"id": items[1].id, "number": 2, "body": "Dùng Postgres", "reason": None,
                                        "deciderName": None, "status": "discussing"}]
        assert built["rejected"] == []
        assert saved.pop("skippedMessageIds") == []
        assert built["highlights"] == [{**saved, "status": "chưa phải quyết định của nhóm"}]
        assert built["timeline"] == [{
            "kind": "highlight", "id": saved["id"], "at": saved["sourceAt"], "channelId": team.channel.id,
            "channelName": "chung", "label": "important", "note": "Đọc kỹ", "segments": saved["segments"]}]
        assert (built["ownMessagesCount"], built["ownMessagesOmitted"]) == (0, 0)
        assert (built["digest"], built["digestPending"], built["digestPlan"]) == (None, False, None)

    def test_build_utcid09_leaves_out_deleted_message(self, session, team):
        create_message(session, team.workspace, team.lan, "Tin đã rút").deleted_at = m.now()
        session.commit()

        assert list_own_texts(build(session, team)) == []

    def test_build_utcid10_does_not_count_channel_summary_as_own_words(self, session, team):
        summary = create_message(session, team.workspace, team.lan, "Bản tóm tắt kênh")
        summary.sender_kind, summary.attachment = "agent", {"type": "summary"}
        session.commit()

        assert list_own_texts(build(session, team)) == []
