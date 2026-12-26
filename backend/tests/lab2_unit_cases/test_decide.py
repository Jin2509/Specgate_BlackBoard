# Runs the Lab 2 unit cases of decide by calling it directly.
from datetime import datetime, timezone

import pytest

from app.ws import board
from app.ws import models as m

from unit_case_data import expect_api_error

MOMENT = datetime(2026, 12, 9, 10, tzinfo=timezone.utc)
LAN = m.User(id="u_lan", display_name="Lan")


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(board.m, "now", lambda: MOMENT)


def create_item(kind: str = "idea", status: str | None = "discussing") -> m.BoardItem:
    return m.BoardItem(number=3, kind=kind, status=status)


def decide(item: m.BoardItem, decision: str, reason: str, role: str = "owner") -> m.BoardItem:
    # decide() never touches the session, so the cases run without a database.
    return board.decide(None, item, LAN, decision, reason, role=role)


def check_reason_is_kept_up_to_2000_characters(length):
    item = decide(create_item(), "decided", "x" * length)

    assert (item.status, item.reason) == ("decided", "x" * 2000)


class TestDecide:
    def test_decide_utcid01_decides_idea_with_reason_decider_and_time(self):
        item = decide(create_item(), "decided", "Đủ nhanh cho đồ án")

        assert (item.status, item.reason, item.decided_by, item.decided_at) == (
            "decided", "Đủ nhanh cho đồ án", "u_lan", MOMENT)

    def test_decide_utcid02_rejects_idea_and_collapses_spaces_in_reason(self):
        item = decide(create_item(), "rejected", "  Quá   tốn\nchi phí ")

        assert (item.status, item.reason) == ("rejected", "Quá tốn chi phí")

    def test_decide_utcid03_keeps_reason_of_2000_characters(self):
        check_reason_is_kept_up_to_2000_characters(2000)

    def test_decide_utcid04_cuts_reason_of_2001_characters(self):
        check_reason_is_kept_up_to_2000_characters(2001)

    def test_decide_utcid05_refuses_member(self):
        item = create_item()

        with expect_api_error(403, "FORBIDDEN", "Chỉ chủ workspace chốt hoặc loại ý."):
            decide(item, "decided", "Đổi ý", role="member")
        assert item.status == "discussing"

    def test_decide_utcid06_refuses_unknown_decision(self):
        with expect_api_error(400, "VALIDATION_ERROR", "Quyết định phải là chốt hoặc loại."):
            decide(create_item(), "approved", "Đổi ý")

    def test_decide_utcid07_refuses_note(self):
        with expect_api_error(400, "NOT_AN_IDEA", "Thẻ #3 là ghi chú, không chốt hay loại được."):
            decide(create_item(kind="note", status=None), "decided", "Đổi ý")

    def test_decide_utcid08_refuses_idea_already_decided(self):
        item = create_item(status="decided")

        with expect_api_error(409, "ALREADY_DECIDED",
                              "Ý #3 đã chốt. Đưa về Đang bàn trước khi quyết định lại."):
            decide(item, "rejected", "Đổi ý")
        assert item.status == "decided"

    def test_decide_utcid09_refuses_blank_reason(self):
        with expect_api_error(400, "REASON_REQUIRED", "Chốt hoặc loại phải có lý do."):
            decide(create_item(), "decided", "   ")
