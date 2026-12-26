# Runs the Lab 2 unit cases of OpenWorkspace by calling get_workspace directly.
import pytest
from sqlalchemy import select

from app.ws import models as m
from app.ws.routers.workspaces import get_workspace

from unit_case_data import expect_api_error


@pytest.fixture()
def lan_personal(session, team) -> m.Workspace:
    return session.scalar(select(m.Workspace).where(m.Workspace.kind == "personal",
                                                    m.Workspace.owner_id == team.lan.id))


class TestOpenWorkspace:
    def test_utcid01_opens_own_personal_workspace(self, session, team, lan_personal):
        opened = get_workspace(lan_personal.id, team.lan, session)

        assert (opened["kind"], opened["name"]) == ("personal", "Của riêng Lan")

    def test_utcid02_hides_personal_workspace_of_another_person(self, session, team, lan_personal):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy workspace."):
            get_workspace(lan_personal.id, team.long, session)

    def test_utcid03_opens_shared_workspace_as_owner(self, session, team):
        assert get_workspace(team.workspace.id, team.lan, session)["myRole"] == "owner"

    def test_utcid04_opens_shared_workspace_as_member(self, session, team):
        assert get_workspace(team.workspace.id, team.long, session)["myRole"] == "member"

    def test_utcid05_refuses_outsider(self, session, team):
        with expect_api_error(403, "NOT_MEMBER", "Bạn chưa là thành viên của workspace này."):
            get_workspace(team.workspace.id, team.ha, session)

    def test_utcid06_refuses_member_who_left(self, session, team):
        membership = session.scalar(select(m.Member).where(m.Member.user_id == team.long.id))
        membership.left_at = m.now()
        session.commit()

        with expect_api_error(403, "NOT_MEMBER", "Bạn chưa là thành viên của workspace này."):
            get_workspace(team.workspace.id, team.long, session)

    def test_utcid07_refuses_unknown_id(self, session, team):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy workspace chung."):
            get_workspace("khong-ton-tai", team.lan, session)
