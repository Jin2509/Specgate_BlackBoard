# Runs the Lab 2 unit cases of update_join_request by calling it directly.
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers.join import JoinRequestUpdate, update_join_request

from unit_case_data import Team, expect_api_error


def create_request(session: Session, team: Team, requester: m.User, status: str = "pending") -> m.JoinRequest:
    request = m.JoinRequest(workspace_id=team.workspace.id, user_id=requester.id, via="code", status=status)
    session.add(request)
    session.commit()
    return request


@pytest.fixture()
def pending(session, team) -> m.JoinRequest:
    """Save the request of Ha that waits for an answer."""
    return create_request(session, team, team.ha)


def update(session: Session, request_id: str, status: str, user: m.User) -> dict:
    return update_join_request(request_id, JoinRequestUpdate(status=status), user, session)


def list_memberships(session: Session, user: m.User) -> list[m.Member]:
    return list(session.scalars(select(m.Member).where(m.Member.user_id == user.id)))


class TestUpdateJoinRequest:
    def test_update_join_request_utcid01_owner_approves(self, session, team, pending):
        assert update(session, pending.id, "approved", team.lan)["status"] == "approved"
        assert [member.role for member in list_memberships(session, team.ha)] == ["member"]

    def test_update_join_request_utcid02_owner_rejects(self, session, team, pending):
        assert update(session, pending.id, "rejected", team.lan)["status"] == "rejected"
        assert list_memberships(session, team.ha) == []

    def test_update_join_request_utcid03_requester_cancels(self, session, team, pending):
        assert update(session, pending.id, "cancelled", team.ha)["status"] == "cancelled"
        assert list_memberships(session, team.ha) == []

    def test_update_join_request_utcid04_member_cannot_approve(self, session, team, pending):
        with expect_api_error(403, "FORBIDDEN", "Chỉ chủ workspace được duyệt yêu cầu tham gia."):
            update(session, pending.id, "approved", team.long)

    def test_update_join_request_utcid05_refuses_request_already_rejected(self, session, team):
        request = create_request(session, team, team.ha, "rejected")

        with expect_api_error(409, "NOT_PENDING", "Yêu cầu này đã được xử lý."):
            update(session, request.id, "approved", team.lan)

    def test_update_join_request_utcid06_hides_request_from_other_member(self, session, team, pending):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy yêu cầu."):
            update(session, pending.id, "cancelled", team.long)

    def test_update_join_request_utcid07_refuses_unknown_request(self, session, team):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy yêu cầu."):
            update(session, "khong-ton-tai", "approved", team.lan)

    @pytest.mark.xfail(strict=True, reason="BR-31: the provisional name can be longer than 40 characters")
    def test_update_join_request_utcid08_keeps_provisional_name_within_40_characters(self, session, team):
        name = "n" * 40
        team.long.display_name = team.ha.display_name = name
        request = create_request(session, team, team.ha)

        update(session, request.id, "approved", team.lan)

        provisional = list_memberships(session, team.ha)[0].nickname
        assert provisional != name and len(provisional) <= 40
