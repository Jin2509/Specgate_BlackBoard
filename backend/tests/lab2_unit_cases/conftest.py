# Provides an in-memory database and the sample team to the Lab 2 unit cases.
from collections.abc import Iterator

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import settings
from app.db import Base
from app.ws.routers import channels, conversations

from unit_case_data import Team, create_team


@pytest.fixture()
def session(monkeypatch: pytest.MonkeyPatch) -> Iterator[Session]:
    """Open a session on a new in-memory database, with the fake agent answering."""
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    # Agent answers and channel summaries are saved in a session of their own, which must reach the same database.
    monkeypatch.setattr(conversations, "SessionLocal", session_factory)
    monkeypatch.setattr(channels, "SessionLocal", session_factory)
    monkeypatch.setattr(settings, "llm_fake", True)
    with session_factory() as open_session:
        yield open_session
    engine.dispose()


@pytest.fixture()
def team(session: Session) -> Team:
    """Save Lan, Long, Ha and their workspace."""
    return create_team(session)
