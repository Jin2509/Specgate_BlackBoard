# Runs the Lab 2 unit cases of _create_by_code by calling it directly.
import pytest
from sqlalchemy import select

from app.errors import ApiError
from app.ws import models as m
from app.ws.routers.join import _create_by_code

from unit_case_data import JOIN_CODE, expect_api_error


class TestCreateByCode:
    def test_create_by_code_utcid01_creates_pending_request(self, session, team):
        request = _create_by_code(JOIN_CODE, team.ha, session)

        assert (request["workspaceId"], request["userId"], request["status"]) == (
            team.workspace.id, team.ha.id, "pending")

    def test_create_by_code_utcid02_updates_waiting_request_when_code_is_typed_loosely(self, session, team):
        first = _create_by_code(JOIN_CODE, team.ha, session)

        second = _create_by_code(" adm-7q3 p ", team.ha, session)

        assert second["id"] == first["id"]
        assert len(session.scalars(select(m.JoinRequest).where(m.JoinRequest.user_id == team.ha.id)).all()) == 1

    @pytest.mark.xfail(strict=True, reason="UC10.CODE.E1: a badly formed code gets no advice to ask for a new one")
    def test_create_by_code_utcid03_refuses_code_of_6_characters(self, session, team):
        with pytest.raises(ApiError) as caught:
            _create_by_code("ADM7Q3", team.ha, session)

        assert (caught.value.status, caught.value.code) == (400, "INVALID_CODE")
        assert "xin mã mới" in caught.value.error

    def test_create_by_code_utcid04_refuses_code_no_workspace_uses(self, session, team):
        with expect_api_error(404, "INVALID_CODE",
                              "Không tìm thấy workspace với mã này. Mã có thể đã được đổi, hãy xin mã mới."):
            _create_by_code("ZZZZZZZ", team.ha, session)

    def test_create_by_code_utcid05_refuses_current_member(self, session, team):
        with expect_api_error(409, "ALREADY_MEMBER", "Bạn đã là thành viên của workspace này."):
            _create_by_code(JOIN_CODE, team.long, session)
