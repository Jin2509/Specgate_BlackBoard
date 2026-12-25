# Writes the team's channel history: the conversation, agent words, a file, an edit, a deletion and highlights.
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.ws import documents as dc
from app.ws import models as m
from app.ws import service as sv

from .actor import Actor, SeedClock
from .chat_script import JOINING_TO_MCP, PLANNING, QUALITY, REPORT, SESSION_OPENERS, SIGN_IN_TO_SENDING

PLAN_TEXT = (
    "# Kế hoạch kiểm thử BlackBoard\n\n## Phạm vi\nUC01 đến UC19, kiểm tay và tự động.\n\n## Kỹ thuật\nPhân vùng "
    "tương đương, giá trị biên, bảng quyết định, chuyển trạng thái, độ phủ nhánh.\n\n## Tiêu chí vào\nMôi trường "
    "local chạy được, dữ liệu thử đã nạp.\n\n## Tiêu chí ra\nKhông còn lỗi Nghiêm trọng đang mở; lỗi Cao có người "
    "phụ trách và hướng sửa."
)
CHECK_AGENT_TEXT = "Để chạy hồi quy, cả nhóm cần thống nhất: 1. dữ liệu thử, 2. trình duyệt, 3. tiêu chí ra."
RISK_AGENT_TEXT = ("Đề xuất chạy hồi quy theo rủi ro: chat riêng trước vì còn lỗi mức Cao, rồi tới highlight cho "
                   "agent và gửi highlight vào kênh.")
REGRESSION_RULE = "Mình đề nghị mỗi lỗi sửa xong phải có một bài test tái hiện đúng lỗi đó."


@dataclass
class Cast:
    """The people of the demo workspace and the names they go by in it."""

    workspace_id: str
    owner: Actor
    members: list[Actor]
    names: dict[str, str]

    def actor(self, role: str) -> Actor:
        if role == "O":
            return self.owner
        return self.members["ABC".index(role) % len(self.members)]

    def text(self, template: str) -> str:
        return template.replace("{O}", self.names["O"]).replace("{A}", self.names["A"]).replace("{B}", self.names["B"])


def _play(cast: Cast, channel: str, lines: list[tuple[str, str]]) -> list[dict]:
    posted: list[dict] = []
    for speaker, template in lines:
        extra = {"replyToId": posted[-1]["id"]} if speaker.endswith(">") else {}
        actor = cast.actor(speaker.rstrip(">"))
        if template.startswith(SESSION_OPENERS):
            SeedClock.next_session()
        posted.append(actor.say(cast.workspace_id, channel, cast.text(template), **extra))
    return posted


def agent_message(session: Session, cast: Cast, channel_name: str, role: str, text: str) -> dict:
    SeedClock.advance(minutes=4)
    owner_id = cast.actor(role).id
    key = session.get(m.ProviderKey, owner_id)
    workspace = session.get(m.Workspace, cast.workspace_id)
    channel = next(c for c in sv.channels(session, cast.workspace_id) if c.name == channel_name)
    message = sv.add_message(session, workspace, channel, kind="agent", sender_id=owner_id, text=text,
                             agent_model=key.model, agent_provider=key.provider)
    session.commit()
    return {"id": message.id, "text": text}


def _attach_plan(session: Session, cast: Cast) -> None:
    SeedClock.advance(minutes=4)
    workspace = session.get(m.Workspace, cast.workspace_id)
    channel = next(c for c in sv.channels(session, cast.workspace_id) if c.name == "chung")
    sv.add_message(session, workspace, channel, kind="human", sender_id=cast.actor("A").id, text="", body=[],
                   attachment=dc.document_attachment("Ke-hoach-kiem-thu.docx", dc.DOCX_MEDIA_TYPE, 48_213, PLAN_TEXT))
    session.commit()


def highlight(actor: Actor, cast: Cast, message: dict, passage: str, **extra: str) -> None:
    """Save a passage of someone else's message for the actor's agent."""
    body = {"segments": [{"messageId": message["id"], "text": passage}], "label": "important", **extra}
    actor.call("POST", f"/workspaces/{cast.workspace_id}/channels/chung/highlights", body)


def _find(posted: list[dict], fragment: str) -> dict:
    return next(message for message in posted if fragment in message["text"])


def _edit_and_delete(cast: Cast) -> None:
    path = f"/workspaces/{cast.workspace_id}/channels/chung/messages"
    author, other = cast.actor("A"), cast.actor("B")
    edited = author.say(cast.workspace_id, "chung", "Mình sẽ cập nhật Defect Log tối nay.")
    author.call("PATCH", f"{path}/{edited['id']}", {"text": "Mình sẽ cập nhật Defect Log sáng mai."})
    removed = other.say(cast.workspace_id, "chung", "Gửi nhầm, mình xoá tin này.")
    other.call("DELETE", f"{path}/{removed['id']}")


def write_channels(session: Session, cast: Cast) -> dict[str, dict]:
    """Returns the messages the boards build on."""
    posted = _play(cast, "chung", PLANNING)
    check = agent_message(session, cast, "chung", "O", CHECK_AGENT_TEXT)
    posted += _play(cast, "chung", SIGN_IN_TO_SENDING)
    risk = agent_message(session, cast, "chung", "A", RISK_AGENT_TEXT)
    posted += _play(cast, "chung", JOINING_TO_MCP)
    posted += _play(cast, "chung", QUALITY) + _play(cast, "chung", REPORT)
    rule = cast.actor("C").say(cast.workspace_id, "chung", REGRESSION_RULE)
    _attach_plan(session, cast)
    _edit_and_delete(cast)

    highlight(cast.owner, cast, _find(posted, "4 bài không đạt"), "189/193 bài đạt",
              note="Đưa vào Test Summary Report.")
    highlight(cast.owner, cast, _find(posted, "TF-04, web báo lỗi"), "xoá luôn câu hỏi khỏi ô soạn",
              note="Ưu tiên sửa trước khi nộp.")
    highlight(cast.owner, cast, _find(posted, "TF-29: ngắt ngay"), "3/3 lượt ra trang lỗi của trình duyệt",
              label="review")
    highlight(cast.owner, cast, risk, "chat riêng trước vì còn lỗi mức Cao")
    highlight(cast.actor("A"), cast, check, "1. dữ liệu thử, 2. trình duyệt")
    highlight(cast.actor("A"), cast, _find(posted, "Tiêu chí ra: không còn"),
              "không còn lỗi Nghiêm trọng đang mở", label="review")
    return {"risk": risk, "rule": rule}


def write_side_channels(cast: Cast) -> None:
    """Smaller channels; the last lines arrive after the owner's last visit, so they show as unread."""
    _play(cast, "tu-dong-hoa", [
        ("O", "Kênh này dành cho job CI và bài chập chờn. Ai thêm bài mới thì ghi mã kịch bản vào tên bài."),
        ("B", "Chạy lại riêng mấy bài đỏ: `pnpm test:e2e --grep \"@TC-UC04-04|@TC-UC04-15\"`."),
    ])
    _play(cast, "loi-phat-hien", [
        ("O", "Mỗi lỗi báo ở đây ghi đủ: mã, mức, bước tái hiện, kết quả mong đợi và kết quả thực tế."),
        ("A", "TF-32: workspace chưa có ý nào vẫn hiện bản tổng hợp rỗng. Mức Thấp, kịch bản Summary-2."),
        ("B", "TF-33: gõ /summarize xong, mục Tóm tắt kênh trên Bảng ý tưởng không hiện. Mức Trung bình."),
    ])
