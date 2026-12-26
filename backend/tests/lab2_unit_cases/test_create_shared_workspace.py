# Runs the Lab 2 unit cases of CreateSharedWorkspace by calling create_workspace directly.
import re

import pytest
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers.workspaces import NewWorkspace, create_workspace

from unit_case_data import create_shared_workspace, create_user, expect_api_error, expect_invalid_field

NAME = "Đồ án SpecGate"
BRIEF = "Chọn đề tài"


@pytest.fixture()
def lan(session: Session) -> m.User:
    return create_user(session, "Lan")


def create_owned_workspaces(session: Session, owner: m.User, count: int) -> None:
    for number in range(1, count + 1):
        create_shared_workspace(session, owner, f"Nhóm {number}")


class TestCreateSharedWorkspace:
    def test_utcid01_creates_hidden_workspace_with_owner_channel_and_code(self, session, lan):
        created = create_workspace(NewWorkspace(name=NAME, brief=BRIEF), lan, session)

        assert (created["kind"], created["name"], created["visibility"]) == ("shared", NAME, "hidden")
        assert (created["ownerId"], created["myRole"]) == (lan.id, "owner")
        assert [channel["name"] for channel in created["channels"]] == ["chung"]
        assert re.fullmatch(r"[A-Z0-9]{7}", created["joinCode"])

    def test_utcid02_collapses_extra_spaces_in_name(self, session, lan):
        created = create_workspace(NewWorkspace(name="  Nhóm   Kiểm   thử  ", brief=BRIEF), lan, session)

        assert created["name"] == "Nhóm Kiểm thử"

    @pytest.mark.parametrize(("name", "brief", "message"), [
        pytest.param("   ", BRIEF, "Thiếu tên.", id="utcid03"),
        pytest.param(NAME, "  ", "Thiếu đề bài.", id="utcid04"),
        pytest.param("", "", "Thiếu tên và đề bài.", id="utcid05"),
    ])
    def test_missing_field_is_refused(self, session, lan, name, brief, message):
        with expect_api_error(400, "MISSING_FIELDS", message):
            create_workspace(NewWorkspace(name=name, brief=brief), lan, session)

    def test_utcid06_keeps_name_of_80_characters(self, session, lan):
        created = create_workspace(NewWorkspace(name="A" * 80, brief=BRIEF), lan, session)

        assert created["name"] == "A" * 80

    def test_utcid07_refuses_name_of_81_characters(self):
        with expect_invalid_field("name", "string_too_long"):
            NewWorkspace(name="A" * 81, brief=BRIEF)

    def test_utcid08_refuses_unknown_visibility(self):
        with expect_invalid_field("visibility", "literal_error"):
            NewWorkspace(name=NAME, brief=BRIEF, visibility="public")

    def test_utcid09_refuses_name_already_owned_ignoring_case(self, session, lan):
        create_shared_workspace(session, lan, NAME)

        with expect_api_error(409, "NAME_TAKEN",
                              'Bạn đã làm chủ một workspace tên "đồ án specgate". Hãy đặt tên khác.'):
            create_workspace(NewWorkspace(name="đồ án specgate", brief=BRIEF), lan, session)

    def test_utcid10_creates_tenth_owned_workspace(self, session, lan):
        create_owned_workspaces(session, lan, 9)

        create_workspace(NewWorkspace(name=NAME, brief=BRIEF), lan, session)

        assert session.query(m.Workspace).filter_by(kind="shared", owner_id=lan.id).count() == 10

    def test_utcid11_refuses_eleventh_owned_workspace(self, session, lan):
        create_owned_workspaces(session, lan, 10)

        with expect_api_error(409, "OWNED_LIMIT", "Mỗi người làm chủ tối đa 10 workspace chung."):
            create_workspace(NewWorkspace(name=NAME, brief=BRIEF), lan, session)
