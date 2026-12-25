# Checks that the testing seed only adds demo data to existing accounts and covers each feature.
import sys
from datetime import datetime, timezone

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session

from app.db import Base
from app.ws import models as m
from app.ws.routers.auth import upsert_identity
from app.ws.testing_seed import __main__ as command
from app.ws.testing_seed.team import plan_team, read_accounts

ACCOUNTS = [("github", "owner-login", "An"), ("github", "second-login", "Bình"),
            ("google", "third@school.test", "Chi"), ("email", "fourth@school.test", "Dũng"),
            ("email", "fifth@school.test", "Giang")]
CREDENTIAL_TABLES = (m.User, m.OAuthAccount, m.ProviderKey, m.ApiToken)


def _database(path, people=ACCOUNTS):
    database = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(database)
    with Session(database) as session:
        for provider, login, name in people:
            upsert_identity(session, provider, login, login, name)
        session.commit()
    return database


def _count(session: Session, model: type, *conditions) -> int:
    return session.scalar(select(func.count()).select_from(model).where(*conditions))


def _accounts_snapshot(session: Session) -> list:
    return [sorted(tuple(str(getattr(row, c.key)) for c in model.__table__.columns)
                   for row in session.scalars(select(model))) for model in CREDENTIAL_TABLES]


@pytest.fixture(scope="module")
def seeded(tmp_path_factory):
    database = _database(tmp_path_factory.mktemp("seed") / "app.db")
    with Session(database) as session:
        before = _accounts_snapshot(session)
    command.seed(database, plan_team(read_accounts(database), None, [], None))
    yield database, before
    database.dispose()


def test_should_leave_accounts_and_credentials_as_they_were(seeded):
    database, before = seeded
    with Session(database) as session:
        assert _accounts_snapshot(session) == before


def test_should_cover_the_features_of_the_demo(seeded):
    database, _ = seeded
    with Session(database) as session:
        workspace = session.scalar(select(m.Workspace).where(m.Workspace.kind == "shared"))
        owner_messages = _count(session, m.Message, m.Message.sender_id == workspace.owner_id,
                                m.Message.sender_kind == "human")
        tasks = list(session.scalars(select(m.Task)))

        assert owner_messages > 50
        assert max(session.scalars(select(m.Message.at))) <= datetime.now(timezone.utc).replace(tzinfo=None)
        assert _count(session, m.ContextDigest) == 1
        assert _count(session, m.Member, m.Member.workspace_id == workspace.id) == 4
        assert _count(session, m.JoinRequest, m.JoinRequest.status == "pending") == 1
        assert set(session.scalars(select(m.BoardItem.status).where(m.BoardItem.kind == "idea"))) == {
            "discussing", "decided", "rejected"}
        assert {task.status for task in tasks} == {"todo", "doing", "done"}
        assert any(task.locked for task in tasks) and any(task.overdue_notified_at for task in tasks)
        assert set(session.scalars(select(m.PrivateHighlight.kind))) == {"passage", "summary", "digest"}
        assert _count(session, m.Highlight) == 6
        assert _count(session, m.Message, m.Message.edited_at.is_not(None)) == 1
        assert _count(session, m.Message, m.Message.deleted_at.is_not(None)) == 1


@pytest.mark.parametrize(("size", "team_size", "has_applicant"), [(2, 2, False), (3, 2, True), (6, 4, True)])
def test_should_share_the_parts_among_the_accounts_there_are(tmp_path, size, team_size, has_applicant):
    people = [("email", f"p{index}@school.test", f"Người {index}") for index in range(size)]
    database = _database(tmp_path / "app.db", people)

    team = plan_team(read_accounts(database), "p1@school.test", [], None)

    assert team.owner.logins == ("p1@school.test",)
    assert (len(team.people), team.applicant is not None) == (team_size, has_applicant)
    database.dispose()


def test_should_seed_a_team_of_two(tmp_path):
    database = _database(tmp_path / "app.db", ACCOUNTS[:2])

    added = command.seed(database, plan_team(read_accounts(database), None, [], None))

    assert added["ws_members"] == 2 and "ws_users" not in added
    database.dispose()


def test_should_write_nothing_until_the_target_is_confirmed(tmp_path, monkeypatch):
    database = _database(tmp_path / "app.db")
    monkeypatch.setattr(command, "engine", database)
    monkeypatch.setattr(sys, "argv", ["testing_seed"])

    command.main()

    with Session(database) as session:
        assert _count(session, m.Workspace, m.Workspace.kind == "shared") == 0 and _count(session, m.Message) == 0
    database.dispose()


def test_should_refuse_to_seed_twice(seeded, monkeypatch):
    database, _ = seeded
    monkeypatch.setattr(command, "engine", database)
    monkeypatch.setattr(sys, "argv", ["testing_seed"])

    with pytest.raises(SystemExit):
        command.main()
