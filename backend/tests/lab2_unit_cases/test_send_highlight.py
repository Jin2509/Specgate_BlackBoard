# Runs the Lab 2 unit cases of SendHighlight by calling send directly.
import pytest
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws.routers.private_highlights import Send, send

from unit_case_data import (
    AGENT_WORDS,
    Team,
    create_private_highlight,
    create_shared_workspace,
    expect_api_error,
    expect_invalid_field,
)


@pytest.fixture()
def highlight(session, team) -> m.PrivateHighlight:
    return create_private_highlight(session, team.lan)


def send_highlights(session: Session, team: Team, sender: m.User, *highlights: m.PrivateHighlight,
                    **fields: object) -> dict:
    body = Send(ids=[highlight.id for highlight in highlights], workspaceId=team.workspace.id, channelId="chung",
                **fields)
    return send(body, sender, session)


def list_card_labels(message: dict) -> list[str]:
    return [card["speakerLabel"] for card in message["cards"]]


class TestSendHighlight:
    def test_utcid01_sends_quote_of_agent(self, session, team, highlight):
        message = send_highlights(session, team, team.lan, highlight)

        assert list_card_labels(message) == ["Claude của Lan"]

    def test_utcid02_sends_two_quotes_without_running_command(self, session, team, highlight):
        other = create_private_highlight(session, team.lan, "Nên bắt đầu với SQLite.")

        message = send_highlights(session, team, team.lan, highlight, other, text="/idea Xem giúp mình")

        assert (len(message["cards"]), message["text"]) == (2, "/idea Xem giúp mình")
        assert session.query(m.BoardItem).count() == 0

    def test_utcid03_labels_passage_cut_mid_sentence(self, session, team):
        passage = create_private_highlight(session, team.lan, "nên dùng phương pháp X",
                                           source_text="Nhóm nên dùng phương pháp X vì nhanh hơn.")

        assert list_card_labels(send_highlights(session, team, team.lan, passage)) == [
            "Claude của Lan (trích một phần)"]

    def test_utcid04_labels_edited_words(self, session, team, highlight):
        edited = "Hãy chạy thêm 80 tác vụ."

        message = send_highlights(session, team, team.lan, highlight, overrides={highlight.id: edited})

        assert list_card_labels(message) == ["Claude của Lan (Lan đã chỉnh)"]
        assert message["cards"][0]["text"] == edited

    def test_utcid05_asks_before_sending_again(self, session, team, highlight):
        send_highlights(session, team, team.lan, highlight)

        with expect_api_error(409, "ALREADY_SENT", "Bạn đã gửi highlight này vào #chung. Gửi lại lần nữa?"):
            send_highlights(session, team, team.lan, highlight)

    def test_utcid06_sends_again_after_confirmation(self, session, team, highlight):
        send_highlights(session, team, team.lan, highlight)

        message = send_highlights(session, team, team.lan, highlight, confirm=True)

        assert message["cards"][0]["text"] == AGENT_WORDS

    def test_utcid07_asks_before_sending_words_read_from_another_team(self, session, team):
        other = create_shared_workspace(session, team.lan, "Nhóm khác")
        highlight = create_private_highlight(session, team.lan, context_workspace_ids=[other.id])

        with expect_api_error(409, "OTHER_CONTEXT",
                              "Đoạn này có thể chứa thông tin của nhóm Nhóm khác. Vẫn gửi sang nhóm này?"):
            send_highlights(session, team, team.lan, highlight)

    def test_utcid08_hides_highlight_of_another_person(self, session, team, highlight):
        with expect_api_error(404, "NOT_FOUND", "Không tìm thấy highlight."):
            send_highlights(session, team, team.long, highlight)

    def test_utcid09_refuses_outsider(self, session, team, highlight):
        with expect_api_error(403, "NOT_MEMBER", "Bạn chưa là thành viên của workspace này."):
            send_highlights(session, team, team.ha, highlight)

    def test_utcid10_refuses_passage_edited_to_blank(self, session, team, highlight):
        with expect_api_error(400, "EMPTY", "Nội dung gửi đi không được trống."):
            send_highlights(session, team, team.lan, highlight, overrides={highlight.id: "   "})

    def test_utcid11_sends_10_highlights(self, session, team):
        highlights = [create_private_highlight(session, team.lan) for _ in range(10)]

        assert len(send_highlights(session, team, team.lan, *highlights)["cards"]) == 10

    def test_utcid12_refuses_11_highlights(self, team):
        with expect_invalid_field("ids", "too_long"):
            Send(ids=[f"ph_{number}" for number in range(11)], workspaceId=team.workspace.id, channelId="chung")
