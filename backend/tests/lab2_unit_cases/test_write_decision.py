# Runs the Lab 2 unit cases of WriteDecision by calling board.write_decision directly.
import pytest
from sqlalchemy.orm import Session

from app.ws import board
from app.ws import models as m

from unit_case_data import Team, create_message, create_shared_workspace, expect_api_error

BODY = "Dùng SQLite cho bản demo"
REASON = "Nhẹ, đủ cho đồ án"
SOURCE_NOT_FOUND = "Không tìm thấy tin được chọn trong workspace này."


def write(session: Session, team: Team, *, body: str = BODY, reason: str = REASON,
          sources: list[m.Message] | None = None) -> m.BoardItem:
    return board.write_decision(session, team.workspace, team.lan, role="owner", body=body, reason=reason,
                                source_message_ids=[message.id for message in sources or []])


@pytest.fixture()
def long_messages(session, team) -> list[m.Message]:
    return [create_message(session, team.workspace, team.long, f"Tin {number}") for number in range(1, 22)]


class TestWriteDecision:
    def test_utcid01_adds_decided_idea_of_owner(self, session, team):
        item = write(session, team)

        assert (item.kind, item.status, item.body, item.reason) == ("idea", "decided", BODY, REASON)
        assert (item.created_by_id, item.decided_by) == (team.lan.id, team.lan.id)

    def test_utcid02_credits_each_speaker_once_and_links_first_source(self, session, team):
        first = create_message(session, team.workspace, team.long, "Nên dùng SQLite")
        second = create_message(session, team.workspace, team.lan, "Đồng ý, nhẹ hơn")

        item = write(session, team, sources=[first, first, second])

        assert item.author_label == "Lan viết lại từ tin của Long và Lan"
        assert item.source_message_id == first.id

    def test_utcid03_saves_blank_reason_as_none(self, session, team):
        item = write(session, team, reason="   ")

        assert (item.status, item.reason) == ("decided", None)

    def test_utcid04_refuses_member(self, session, team):
        with expect_api_error(403, "FORBIDDEN", "Chỉ chủ workspace chốt hoặc loại ý."):
            board.write_decision(session, team.workspace, team.long, role="member", body=BODY, reason=REASON)

    def test_utcid05_refuses_blank_body(self, session, team):
        with expect_api_error(400, "EMPTY", "Nội dung thẻ đang trống."):
            write(session, team, body="   ")

    def test_utcid06_accepts_20_sources(self, session, team, long_messages):
        assert write(session, team, sources=long_messages[:20]).status == "decided"

    def test_utcid07_refuses_21_sources(self, session, team, long_messages):
        with expect_api_error(400, "VALIDATION_ERROR", "Chọn tối đa 20 tin để viết thành ý chốt."):
            write(session, team, sources=long_messages)

    def test_utcid08_refuses_source_of_another_workspace(self, session, team):
        other = create_shared_workspace(session, team.lan, "Nhóm khác")
        foreign_message = create_message(session, other, team.lan, "Tin T9")

        with expect_api_error(404, "NOT_FOUND", SOURCE_NOT_FOUND):
            write(session, team, sources=[foreign_message])

    def test_utcid09_refuses_system_message_as_source(self, session, team):
        system_message = create_message(session, team.workspace, None, "Các lệnh:")

        with expect_api_error(404, "NOT_FOUND", SOURCE_NOT_FOUND):
            write(session, team, sources=[system_message])
