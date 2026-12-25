# Creates private conversations and highlights for the owner and one member, and the cards sent from them.
from sqlalchemy.orm import Session

from app.ws import documents as dc
from app.ws import models as m

from . import agent_script as script
from .actor import Actor, SeedClock
from .channel_story import PLAN_TEXT, Cast


def _conversation(actor: Actor, title: str, workspace_id: str) -> str:
    SeedClock.advance(minutes=30)
    return actor.call("POST", "/conversations", {"title": title, "workspaceId": workspace_id})["id"]


def _ask(actor: Actor, conversation_id: str, question: str) -> str:
    SeedClock.advance(minutes=3)
    path = f"/conversations/{conversation_id}/turns?stream=false"
    return actor.call("POST", path, {"text": question})["turn"]["id"]


def _keep(actor: Actor, conversation_id: str, turn_id: str, text: str, color: str, note: str | None = None) -> str:
    SeedClock.advance(minutes=1)
    body = {"conversationId": conversation_id, "turnId": turn_id, "text": text, "color": color, "note": note}
    return actor.call("POST", "/private-highlights", body)["id"]


def _send(cast: Cast, ids: list[str], text: str) -> None:
    SeedClock.advance(minutes=8)
    cast.owner.call("POST", "/private-highlights/send", {
        "ids": ids, "workspaceId": cast.workspace_id, "channelId": "chung", "text": cast.text(text)})


def _boundary_work(cast: Cast) -> dict[str, str]:
    owner = cast.owner
    conversation = _conversation(owner, "Ca biên cho mã đăng nhập", cast.workspace_id)
    boundary = _ask(owner, conversation, script.BOUNDARY_QUESTION)
    decision = _ask(owner, conversation, script.DECISION_QUESTION)
    SeedClock.advance(minutes=2)
    owner.call("POST", f"/conversations/{conversation}/turns/{decision}/regenerate?stream=false")
    question = owner.call("GET", f"/conversations/{conversation}")["turns"][0]["id"]
    kept = {
        "pink": _keep(owner, conversation, boundary, "Ba biên cần kiểm là độ dài mã, thời hạn và số lần thử.",
                      "pink", "hỏi lại nhóm"),
        "yellow": _keep(owner, conversation, boundary, "giả lập đồng hồ thay vì chờ 10 phút", "yellow"),
        "green": _keep(owner, conversation, boundary, "Nhớ ghi kết quả mong đợi cho từng ô", "green"),
        "own": _keep(owner, conversation, question, "hết hạn sau 10 phút, sai tối đa 5 lần", "blue"),
    }
    owner.call("PATCH", f"/private-highlights/{kept['green']}",
               {"text": "Nhớ ghi kết quả mong đợi và bằng chứng cho từng ô"})
    return kept


def _plan_review(session: Session, cast: Cast) -> str:
    owner = cast.owner
    conversation = _conversation(owner, "Rà soát Test Plan", cast.workspace_id)
    session.add(m.ConversationDocument(
        conversation_id=conversation, owner_id=owner.id, file_name="Ke-hoach-kiem-thu.docx",
        media_type=dc.DOCX_MEDIA_TYPE, size_bytes=48_213, markdown=PLAN_TEXT, char_count=len(PLAN_TEXT)))
    session.commit()
    plan = _ask(owner, conversation, script.PLAN_QUESTION)
    risk = _ask(owner, conversation, script.RISK_QUESTION)
    _keep(owner, conversation, plan, "tài liệu đính kèm", "yellow")
    _keep(owner, conversation, risk, "Chạy trước chat riêng vì đang còn lỗi mức Cao", "pink")
    summary = owner.call("POST", f"/conversations/{conversation}/summary")["id"]
    turns = owner.call("GET", f"/conversations/{conversation}")["turns"]
    owner.call("PATCH", f"/private-highlights/{summary}", {"attachedTurnIds": [t["id"] for t in turns][:4]})
    # "Tóm tắt tin cũ": the owner has written more than the agent reads word for word.
    owner.call("POST", f"/conversations/{conversation}/context/digest")
    owner.call("POST", "/private-highlights/from-digest", {"workspaceId": cast.workspace_id})
    return summary


def _member_card(cast: Cast) -> None:
    """A message with the member's own words and a quote, pinned as two separate voices."""
    member = cast.actor("C")
    conversation = _conversation(member, "Unit test cho add_highlight", cast.workspace_id)
    turn = _ask(member, conversation, script.UNIT_QUESTION)
    card = _keep(member, conversation, turn, "Mỗi điều kiện từ chối là một ca", "purple")
    sent = member.say(cast.workspace_id, "chung", "Mình chia ca theo gợi ý này, mọi người xem giúp.", quoteIds=[card])
    cast.owner.say(cast.workspace_id, "chung", "/pin", replyToId=sent["id"], pinPart="both")


def fill_private_space(session: Session, cast: Cast) -> None:
    SeedClock.next_session()
    kept = _boundary_work(cast)
    summary = _plan_review(session, cast)
    _send(cast, [kept["yellow"]], "@{A} nhờ bạn xem giúp đoạn này trước khi viết test.")
    _send(cast, [kept["green"]], "Mình sửa lại câu của agent, cả nhóm dùng bản này nhé.")
    _send(cast, [summary], "Tóm tắt buổi rà soát Test Plan.")
    _member_card(cast)
