# Runs the demo story in a temporary copy of the database, in the order a team would have worked.
from fastapi.testclient import TestClient
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session

from app.config import settings
from app.db import SessionLocal
from app.db import engine as application_engine
from app.main import app
from app.ws import models as m
from app.ws import service as sv
from app.ws.security import encrypt_key

from .actor import Actor, SeedClock
from .agent_script import ScriptedAgent
from .board import announce_overdue_tasks, fill_idea_board, fill_task_board
from .channel_story import Cast, write_channels, write_side_channels
from .private_space import fill_private_space
from .team import DEMO_WORKSPACE_NAME, Team

PLACEHOLDER_KEY = "sk-demo-placeholder-key-0001"
FALLBACK_MODEL = "claude-sonnet-5-5"
BRIEF = (
    "Đồ án môn Kiểm thử phần mềm: kiểm thử hệ thống BlackBoard theo 19 use case. Sản phẩm nộp gồm Test Plan, "
    "kịch bản hộp đen, unit test hộp trắng, kiểm thử tự động bằng Playwright và pytest, Defect Log và Test "
    "Summary Report."
)
TEAM_ROLES = ("Trưởng nhóm kiểm thử", "Kiểm thử hộp đen", "Tự động hoá e2e", "Unit test và độ phủ")
APPLICANT_MESSAGE = "Cho mình vào phụ phần kiểm thử API nhé."


def _use_placeholder_keys(session: Session, team: Team) -> None:
    """The API only answers for someone with a readable key. These rows exist in the temporary copy only."""
    for person in team.people:
        key = session.get(m.ProviderKey, person.id)
        if key:
            key.secret = encrypt_key(PLACEHOLDER_KEY)
        else:
            session.add(m.ProviderKey(user_id=person.id, provider="anthropic", model=FALLBACK_MODEL,
                                      models=[FALLBACK_MODEL], secret=encrypt_key(PLACEHOLDER_KEY),
                                      key_last4=PLACEHOLDER_KEY[-4:]))
    session.commit()


def _open_workspace(session: Session, client: TestClient, team: Team) -> Cast:
    owner, members = Actor(client, team.owner.id), [Actor(client, person.id) for person in team.members]
    created = owner.call("POST", "/workspaces", {"name": DEMO_WORKSPACE_NAME, "brief": BRIEF,
                                                 "visibility": "discoverable"})
    workspace_id = created["id"]
    code = session.get(m.Workspace, workspace_id).join_code
    for channel in ("tu-dong-hoa", "loi-phat-hien"):
        owner.call("POST", f"/workspaces/{workspace_id}/channels", {"name": channel})
    for member in members:
        SeedClock.advance(minutes=3)
        request = member.call("POST", "/join-requests", {"code": code})
        owner.call("PATCH", f"/join-requests/{request['id']}", {"status": "approved"})
    for actor, team_role in zip([owner, *members], TEAM_ROLES):
        actor.call("PUT", f"/workspaces/{workspace_id}/members/me/team-role", {"teamRole": team_role})
    cast = Cast(workspace_id=workspace_id, owner=owner, members=members, names={})
    cast.names = {role: sv.name_of(session, cast.actor(role).id, workspace_id) for role in ("O", "A", "B")}
    return cast


def _tell(session: Session, client: TestClient, team: Team) -> None:
    _use_placeholder_keys(session, team)
    cast = _open_workspace(session, client, team)
    messages = write_channels(session, cast)
    ideas = fill_idea_board(session, cast, messages)
    fill_private_space(session, cast)
    # Tasks start four days back, so a deadline of two days ago was still ahead when its task was added.
    SeedClock.jump_to_recent(hours_ago=96)
    fill_task_board(session, cast, ideas)
    cast.owner.say(cast.workspace_id, "chung", "/summarize")
    cast.owner.say(cast.workspace_id, "chung", "/help")
    if team.applicant:
        Actor(client, team.applicant.id).call("POST", "/join-requests", {"workspaceId": cast.workspace_id,
                                                                         "message": APPLICANT_MESSAGE})
    SeedClock.jump_to_recent(hours_ago=1)
    announce_overdue_tasks(session)
    write_side_channels(cast)


def build_story(scratch: Engine, team: Team) -> None:
    """Writes the demo workspace through the API into `scratch`, which already holds the accounts."""
    original_llm_fake = settings.llm_fake
    settings.llm_fake = True
    SessionLocal.configure(bind=scratch)
    SeedClock.start()
    try:
        with ScriptedAgent(), SessionLocal() as session:
            _tell(session, TestClient(app), team)
    finally:
        SeedClock.stop()
        SessionLocal.configure(bind=application_engine)
        settings.llm_fake = original_llm_fake
