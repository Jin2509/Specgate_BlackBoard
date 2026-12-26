# Builds the sample team and checks refusals for the Lab 2 unit cases.
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass

import pytest
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.ws import models as m
from app.ws import service as sv
from app.ws.security import encrypt_key

JOIN_CODE = "ADM7Q3P"
MODEL = "claude-sonnet-5-5"
AGENT_WORDS = "Hãy chạy thêm 40 tác vụ."
# The fake provider refuses short keys and reports keys ending in 0000 as out of quota.
API_KEY = "sk-test-aaaaaaaaaaaaaaaaaaaa1234"
EMPTY_QUOTA_KEY = "sk-test-aaaaaaaaaaaaaaaaaaaa0000"


@dataclass(frozen=True)
class Team:
    """Lan owns the shared workspace, Long is a member and Ha has not joined."""

    lan: m.User
    long: m.User
    ha: m.User
    workspace: m.Workspace
    channel: m.Channel


def create_user(session: Session, name: str) -> m.User:
    """Save a user together with the personal workspace every account has."""
    user = m.User(display_name=name)
    session.add(user)
    session.flush()
    session.add(m.Workspace(kind="personal", name=f"Của riêng {name}", owner_id=user.id))
    return user


def create_shared_workspace(session: Session, owner: m.User, name: str, join_code: str | None = None) -> m.Workspace:
    """Save a shared workspace with its owner and the default channel."""
    workspace = m.Workspace(kind="shared", name=name, brief="Chọn đề tài", owner_id=owner.id, join_code=join_code)
    session.add(workspace)
    session.flush()
    session.add(m.Member(workspace_id=workspace.id, user_id=owner.id, role="owner"))
    create_channel(session, workspace, "chung")
    return workspace


def create_channel(session: Session, workspace: m.Workspace, name: str) -> m.Channel:
    """Save a channel of the workspace."""
    channel = m.Channel(workspace_id=workspace.id, name=name)
    session.add(channel)
    session.flush()
    return channel


def create_member(session: Session, workspace: m.Workspace, user: m.User, color: int) -> m.Member:
    """Save the user as an ordinary member of the workspace."""
    member = m.Member(workspace_id=workspace.id, user_id=user.id, role="member", color=color)
    session.add(member)
    session.flush()
    return member


def create_key(session: Session, user: m.User, api_key: str = API_KEY) -> None:
    """Save an API key of the user, as the settings page would after checking it."""
    session.add(m.ProviderKey(user_id=user.id, provider="anthropic", secret=encrypt_key(api_key),
                              key_last4=api_key[-4:], model=MODEL))
    session.commit()


def create_private_highlight(session: Session, owner: m.User, text: str = AGENT_WORDS,
                             **fields: object) -> m.PrivateHighlight:
    """Save words of the owner's agent as a private highlight; without a source the passage is the whole answer."""
    highlight = m.PrivateHighlight(**{"owner_id": owner.id, "speaker_kind": "agent", "model": MODEL, "text": text,
                                      "original_text": text, "source_text": text, **fields})
    session.add(highlight)
    session.commit()
    return highlight


def create_team(session: Session) -> Team:
    """Save the people and the workspace that most Lab 2 preconditions describe."""
    lan, long, ha = (create_user(session, name) for name in ("Lan", "Long", "Hà"))
    workspace = create_shared_workspace(session, lan, "Đồ án SpecGate", JOIN_CODE)
    create_member(session, workspace, long, color=1)
    session.commit()
    return Team(lan, long, ha, workspace, sv.channels(session, workspace.id)[0])


def create_message(session: Session, workspace: m.Workspace, sender: m.User | None, text: str,
                   channel: m.Channel | None = None) -> m.Message:
    """Save a channel message; without a sender it is a message of the system."""
    channel = channel or sv.channels(session, workspace.id)[0]
    message = sv.add_message(session, workspace, channel, kind="human" if sender else "system",
                             sender_id=sender.id if sender else "system", text=text)
    session.commit()
    return message


@contextmanager
def expect_api_error(status: int, code: str, message: str) -> Iterator[None]:
    """Check that the block is refused with exactly this status, code and message."""
    with pytest.raises(ApiError) as caught:
        yield
    assert (caught.value.status, caught.value.code, caught.value.error) == (status, code, message)


@contextmanager
def expect_invalid_field(field: str, error_type: str) -> Iterator[None]:
    """Check that the request model refuses this one field; the API answers such a refusal with 400 VALIDATION_ERROR."""
    with pytest.raises(ValidationError) as caught:
        yield
    assert [(error["loc"], error["type"]) for error in caught.value.errors()] == [((field,), error_type)]
