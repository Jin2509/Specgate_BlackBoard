# Runs the Lab 2 unit cases of ApproveJoinRequest by calling update_join_request directly.
import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws import service as sv
from app.ws.routers.join import JoinRequestUpdate, update_join_request

from unit_case_data import Team, create_user, expect_api_error, expect_invalid_field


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


class TestApproveJoinRequest:
    def test_utcid01_owner_approves(self, session, team, pending):
        assert update(session, pending.id, "approved", team.lan)["status"] == "approved"
        assert [member.role for member in list_memberships(session, team.ha)] == ["member"]

    def test_utcid02_owner_rejects(self, session, team, pending):
        assert update(session, pending.id, "rejected", team.lan)["status"] == "rejected"
        assert list_memberships(session, team.ha) == []

    def test_utcid03_requester_cancels(self, session, team, pending):
        assert update(session, pending.id, "cancelled", team.ha)["status"] == "cancelled"
        assert list_memberships(session, team.ha) == []

    def test_utcid04_newcomer_with_taken_name_gets_provisional_one(self, session, team):
        newcomer = create_user(session, "Long")
        request = create_request(session, team, newcomer)

        update(session, request.id, "approved", team.lan)

        member = list_memberships(session, newcomer)[0]
        assert (member.nickname, member.needs_nickname) == ("Long 2", True)

    def test_utcid05_returning_member_keeps_name_and_row(self, session, team):
        membership = list_memberships(session, team.long)[0]
        membership.left_at = m.now()
        request = create_request(session, team, team.long)

        update(session, request.id, "approved", team.lan)

        assert [(member.id, member.left_at) for member in list_memberships(session, team.long)] == [
            (membership.id, None)]
        assert sv.name_of(session, team.long.id, team.workspace.id) == "Long"

    def test_utcid06_member_cannot_approve(self, session, team, pending):
        with expect_api_error(403, "FORBIDDEN", "Chỉ chủ workspace được duyệt yêu cầu tham gia."):
            update(session, pending.id, "approved", team.long)

    def test_utcid07_refuses_request_already_rejected(self, session, team):
        request = create_request(session, team, team.ha, "rejected")

        with expect_api_error(409, "NOT_PENDING", "Yêu cầu này đã được xử lý."):
            update(session, request.id, "approved", team.lan)

    def test_utcid08_refuses_to_cancel_approved_request(self, session, team, pending):
        update(session, pending.id, "approved", team.lan)

        with expect_api_error(409, "NOT_PENDING", "Yêu cầu này không còn chờ duyệt."):
            update(session, pending.id, "cancelled", team.ha)

    def test_utcid09_hides_request_from_other_member(self, session, team, pending):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy yêu cầu."):
            update(session, pending.id, "cancelled", team.long)

    def test_utcid10_refuses_unknown_status(self):
        with expect_invalid_field("status", "literal_error"):
            JoinRequestUpdate(status="pending")

    def test_utcid11_refuses_unknown_request(self, session, team):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy yêu cầu."):
            update(session, "khong-ton-tai", "approved", team.lan)
