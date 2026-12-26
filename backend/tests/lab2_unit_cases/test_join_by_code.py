# Runs the Lab 2 unit cases of JoinByCode by calling _create_by_code directly.
import pytest
from sqlalchemy import select

from app.ws import models as m
from app.ws.routers.join import _create_by_code

from unit_case_data import JOIN_CODE, expect_api_error


class TestJoinByCode:
    def test_utcid01_creates_pending_request(self, session, team):
        request = _create_by_code(JOIN_CODE, team.ha, session)

        assert (request["workspaceId"], request["userId"], request["status"]) == (
            team.workspace.id, team.ha.id, "pending")

    def test_utcid02_updates_waiting_request_when_code_is_typed_loosely(self, session, team):
        first = _create_by_code(JOIN_CODE, team.ha, session)

        second = _create_by_code(" adm-7q3 p ", team.ha, session)

        assert second["id"] == first["id"]
        assert len(session.scalars(select(m.JoinRequest).where(m.JoinRequest.user_id == team.ha.id)).all()) == 1

    @pytest.mark.parametrize("code", [
        pytest.param("ADM7Q3", id="utcid03"),
        pytest.param("ADM7Q3PA", id="utcid04"),
        pytest.param("ADM7Q3!", id="utcid05"),
    ])
    def test_malformed_code_is_refused(self, session, team, code):
        with expect_api_error(400, "INVALID_CODE", "Mã gồm 7 ký tự chữ và số, ví dụ ADM7Q3P."):
            _create_by_code(code, team.ha, session)

    def test_utcid06_refuses_code_no_workspace_uses(self, session, team):
        with expect_api_error(404, "INVALID_CODE",
                              "Không tìm thấy workspace với mã này. Mã có thể đã được đổi, hãy xin mã mới."):
            _create_by_code("ZZZZZZZ", team.ha, session)

    def test_utcid07_refuses_current_member(self, session, team):
        with expect_api_error(409, "ALREADY_MEMBER", "Bạn đã là thành viên của workspace này."):
            _create_by_code(JOIN_CODE, team.long, session)
