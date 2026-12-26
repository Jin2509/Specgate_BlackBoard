# Runs the Lab 2 unit cases of BuildGroupContext by calling context.build directly.
import asyncio
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import board, context
from app.ws import models as m
from app.ws.providers import Target
from app.ws.routers.channels import NewHighlight, Post, Segment, add_highlight, post_message

from unit_case_data import API_KEY, MODEL, Team, create_key, create_message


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


class TestBuildGroupContext:
    def test_utcid01_reads_brief_team_own_messages_and_highlights(self, session, team):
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

    def test_utcid02_groups_ideas_by_status(self, session, team):
        for decision in ("decided", "rejected", None):
            item = board.add_item(session, team.workspace, kind="idea", body="Ý", by_kind="human", by_id=team.long.id)
            if decision:
                board.decide(session, item, team.lan, decision, "Lý do", role="owner")

        built = build(session, team)

        numbers = {group: [card["number"] for card in built[group]] for group in ("decided", "rejected", "discussing")}
        assert numbers == {"decided": [1], "rejected": [2], "discussing": [3]}

    def test_utcid03_lists_only_unfinished_tasks(self, session, team):
        session.add_all(m.Task(workspace_id=team.workspace.id, number=number, body=status, status=status,
                               created_by=team.lan.id) for number, status in ((1, "done"), (2, "todo")))
        session.commit()

        assert [task["number"] for task in build(session, team)["tasks"]] == [2]

    def test_utcid04_leaves_out_channel_summary(self, session, team):
        create_key(session, team.lan)
        create_message(session, team.workspace, team.lan, "Tin của Lan")
        asyncio.run(post_message(team.workspace.id, "chung", Post(text="/summarize"), team.lan, session))
        summary = session.scalars(select(m.Message).where(m.Message.sender_kind == "agent")).one()

        built = build(session, team)

        assert "Tin của Lan" in list_own_texts(built)
        assert summary.id not in [entry["id"] for entry in built["timeline"]]

    def test_utcid05_sends_all_50_messages(self, session, team):
        create_own_messages(session, team, 50)

        built = build(session, team)

        assert (len(list_own_texts(built)), built["ownMessagesOmitted"]) == (50, 0)

    def test_utcid06_sends_newest_50_of_51_messages(self, session, team):
        create_own_messages(session, team, 51)

        built = build(session, team)

        assert (len(list_own_texts(built)), list_own_texts(built)[0]) == (50, "Tin 2")
        assert built["ownMessagesOmitted"] == 1

    def test_utcid07_puts_summary_of_5_old_messages_first(self, session, team):
        create_own_messages(session, team, 55)
        summarize_old_messages(session, team)

        built = build(session, team)

        assert (built["timeline"][0]["kind"], built["timeline"][0]["count"]) == ("digest", 5)
        assert list_own_texts(built) == [f"Tin {number}" for number in range(6, 56)]

    def test_utcid08_gives_nothing_to_outsider(self, session, team):
        assert context.build(session, team.ha, team.workspace.id) is None

    def test_utcid09_gives_nothing_for_personal_workspace(self, session, team):
        personal = session.scalars(select(m.Workspace).where(m.Workspace.kind == "personal",
                                                             m.Workspace.owner_id == team.lan.id)).one()

        assert context.build(session, team.lan, personal.id) is None

    def test_utcid10_keeps_3_old_messages_word_for_word(self, session, team):
        create_own_messages(session, team, 53)
        summarize_old_messages(session, team)

        built = build(session, team)

        assert [entry["text"] for entry in built["timeline"] if entry.get("fromDigest")] == ["Tin 1", "Tin 2", "Tin 3"]
        assert "digest" not in [entry["kind"] for entry in built["timeline"]]
