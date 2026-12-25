"""Channels of a shared workspace: messages, commands, realtime stream, highlights (UC06, UC10-UC13).

FR-43: nothing here calls a model on a mention. The only model call is /summarize, run by the workspace owner
with the owner's own agent and key (BR-02, FR-55).
"""

import asyncio
import json
from collections.abc import AsyncIterator
from typing import Literal

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.errors import ApiError
from app.config import settings
from app.ws import commands as cmd
from app.ws import context as cx
from app.ws import documents as dc
from app.ws import messages as ms
from app.ws import models as m
from app.ws import providers as pv
from app.ws import service as sv
from app.ws.deps import channel_of, current_user, db, not_found, require_member
from app.ws.routers import private_highlights as ph
from app.ws.realtime import broker, channel_topic
from app.ws.security import decrypt_key

router = APIRouter(prefix="/workspaces/{ws_id}/channels/{channel_id}", tags=["channels"])


@router.get("/messages")
def list_messages(ws_id: str, channel_id: str, after: int | None = Query(None, description="seq: chỉ lấy tin mới hơn"),
                  before: int | None = Query(None, description="seq: chỉ lấy tin cũ hơn, để đọc lùi"),
                  limit: int = Query(200, ge=1, le=500), user: m.User = Depends(current_user),
                  s: Session = Depends(db)) -> dict:
    """FR-40: senderKind human | agent (agentModel + owner) | system. `ownMessageIds`: messages that are already
    in the user's agent context (FR-23); `myHighlights`: the user's own chalk marks in this channel (FR-24).
    `after` reads forward and `before` reads backward, so a long channel can be paged in both directions."""
    ws, _ = require_member(s, ws_id, user)
    ch = channel_of(s, ws, channel_id, reader_id=user.id)
    q = select(m.Message).where(m.Message.channel_id == ch.id)
    if before is not None:
        # Newest of the older block first, then flipped, so the page stays oldest-first like every other read.
        q = q.where(m.Message.seq < before).order_by(m.Message.seq.desc()).limit(limit)
        rows = list(reversed(list(s.scalars(q))))
    elif after is not None:
        q = q.where(m.Message.seq > after).order_by(m.Message.seq).limit(limit)
        rows = list(s.scalars(q))
    else:
        rows = list(reversed(list(s.scalars(q.order_by(m.Message.seq.desc()).limit(limit)))))
    sv.preload_messages(s, ws.id, rows)
    # Read in full now: the commit below hands the connection back, and an open cursor would outlive it.
    hls = list(s.scalars(select(m.Highlight).where(m.Highlight.owner_id == user.id, m.Highlight.channel_id == ch.id)
                         .order_by(m.Highlight.at)))
    if after is None and before is None and rows:
        # Opening the channel reads it (flow §2: the dot on the rail and on the channel name goes away).
        sv.mark_read(s, user.id, ch, rows[-1].seq)
        s.commit()
    return {
        "channel": {"id": ch.id, "name": ch.name},
        "messages": [sv.message_out(s, x) for x in rows],
        "ownMessageIds": [x.id for x in rows if sv.is_own(x, user.id)],
        "myHighlights": [sv.highlight_out(s, h) for h in hls],
        "lastSeq": rows[-1].seq if rows else after,
        "firstSeq": rows[0].seq if rows else before,
    }


class Read(BaseModel):
    seq: int | None = Field(None, description="seq cuối đã đọc; bỏ trống = tin mới nhất của kênh")


@router.put("/read", status_code=204)
def mark_read(ws_id: str, channel_id: str, body: Read, user: m.User = Depends(current_user), s: Session = Depends(db)) -> None:
    """flow §2: the open channel calls this as new messages arrive, so its dots stay off."""
    ws, _ = require_member(s, ws_id, user)
    sv.mark_read(s, user.id, channel_of(s, ws, channel_id), body.seq)
    s.commit()


class Post(BaseModel):
    text: str = Field("", max_length=20000)
    replyToId: str | None = Field(None, description="Tin đang trả lời (dùng cho /pin)")
    quoteIds: list[str] = Field(default_factory=list, max_length=10,
                                description="flow §6: highlight riêng chèn bằng \"@ Highlight của tôi\"")
    confirm: bool = Field(False, description="Gửi dù highlight đã được gửi vào kênh này")
    confirmContext: bool = Field(False, description="Gửi dù highlight được viết khi agent đọc ngữ cảnh của nhóm khác")
    pinPart: Literal["text", "card", "both"] | None = Field(
        None, description="/pin một tin có cả lời của người lẫn thẻ: ghim phần nào (flow §11)")


@router.post("/messages", status_code=201)
async def post_message(ws_id: str, channel_id: str, body: Post, user: m.User = Depends(current_user),
                       s: Session = Depends(db)) -> dict:
    """UC10. A message starting with a command runs it (BR-08: only people's messages run commands)."""
    ws, mem = require_member(s, ws_id, user)
    ch = channel_of(s, ws, channel_id)
    text = body.text.strip()
    if not text and not body.quoteIds:
        raise ApiError(400, "Tin nhắn đang trống.", "EMPTY")
    quotes = ph.load_mine(s, user, body.quoteIds) if body.quoteIds else []
    ph.check_context(s, quotes, ws, body.confirmContext)
    dup = ph.duplicates(quotes, ch)
    if dup and not body.confirm:
        raise ApiError(409, f"Bạn đã gửi highlight này vào #{ch.name} trước đó. Gửi lại lần nữa?", "ALREADY_SENT")
    reply_to = None
    if body.replyToId:
        reply_to = s.get(m.Message, body.replyToId)
        if not reply_to or reply_to.workspace_id != ws.id or reply_to.deleted_at:
            raise not_found("Không tìm thấy tin đang trả lời.")
    if not quotes and (cmd.parse(text) or ("",))[0] == "/pin" and reply_to and cmd.pin_needs_choice(reply_to) \
            and not body.pinPart:
        # flow §11: the words of a person and the card they carry are two voices; the person who pins chooses.
        raise ApiError(409, "Tin này có cả lời của người gửi lẫn thẻ trích dẫn. Chọn phần cần ghim.", "PIN_CHOICE")

    names = [t["user"]["displayName"] for t in sv.team(s, ws)]
    msg = sv.add_message(s, ws, ch, kind="human", sender_id=user.id, text=text,
                         body=sv.to_segments(text, names) if text else [], reply_to_id=reply_to.id if reply_to else None,
                         cards=ph.quote_cards(s, user, ws, quotes) if quotes else None)
    if quotes:
        ph.record_sends(quotes, ws, ch, msg)
    # A message carrying quotes is a message, not a command.
    outcome = cmd.run(s, ws, ch, user, mem.role, msg, reply_to, pin_part=body.pinPart) if not quotes else cmd.Outcome()
    sv.mark_read(s, user.id, ch, msg.seq)
    posted = [msg] + [sv.add_message(s, ws, ch, kind="system", sender_id="system", text=t, attachment=a, cards=c)
                      for t, a, c in outcome.replies]
    s.commit()
    sv.publish(s, posted)

    if outcome.summarize:
        posted.append(await _summarize(ws.id, ch.id, user))
    return {"messages": [sv.message_out(s, x) for x in posted]}


class MessageUpdate(BaseModel):
    text: str = Field(max_length=20000)


@router.patch("/messages/{message_id}")
def update_message(ws_id: str, channel_id: str, message_id: str, body: MessageUpdate,
                   user: m.User = Depends(current_user), s: Session = Depends(db)) -> dict:
    """The sender rewrites their own words; the message is then marked as edited."""
    ws, _ = require_member(s, ws_id, user)
    msg = ms.get_message(s, channel_of(s, ws, channel_id), message_id)
    ms.update_message(s, ws, msg, user.id, body.text)
    s.commit()
    ms.publish_update(s, msg)
    return sv.message_out(s, msg)


@router.delete("/messages/{message_id}", status_code=204)
def delete_message(ws_id: str, channel_id: str, message_id: str, user: m.User = Depends(current_user),
                   s: Session = Depends(db)) -> None:
    """The sender takes a message back, including a file they posted."""
    ws, _ = require_member(s, ws_id, user)
    msg = ms.get_message(s, channel_of(s, ws, channel_id), message_id)
    ms.delete_message(s, msg, user.id)
    s.commit()
    ms.publish_update(s, msg)


@router.post("/documents", status_code=201)
async def post_document(ws_id: str, channel_id: str, file: UploadFile = File(...), user: m.User = Depends(current_user),
                        s: Session = Depends(db)) -> dict:
    """Reads a PDF or Word file and posts its text to the channel as a message; the file itself is not kept."""
    ws, _ = require_member(s, ws_id, user)
    ch = channel_of(s, ws, channel_id)
    # One byte over the limit is enough to refuse the file without reading all of it.
    content = await file.read(settings.document_size_max_bytes + 1)
    name, media_type, text = dc.read_upload(file.filename or "", content)
    msg = sv.add_message(s, ws, ch, kind="human", sender_id=user.id, text="", body=[],
                         attachment=dc.document_attachment(name, media_type, len(content), text))
    sv.mark_read(s, user.id, ch, msg.seq)
    s.commit()
    sv.publish(s, [msg])
    return {"messages": [sv.message_out(s, msg)]}


CHANNEL_SUMMARY_FRAME = (
    "Tóm tắt đoạn chat của kênh bằng tiếng Việt, viết bằng Markdown, đúng các mục sau và không thêm mục nào:\n"
    "## Các ý chính\n## Điểm còn tranh luận\n"
    "Mỗi ý là một gạch đầu dòng, bắt đầu bằng tên người đưa ra ý trong ngoặc vuông và in đậm, ví dụ "
    "\"- **[Khang]** cho rằng…\"; lời của agent do ai gửi thì ghi như \"- **[Claude của Lan]** đề xuất…\". "
    "Không gộp ý của hai người thành một. Mục không có ý nào thì ghi \"- Chưa có\". "
    "Chỉ dùng đoạn chat bên dưới, không thêm điều gì kênh chưa nói. Không tự chốt hay loại ý nào."
)


async def _summarize(ws_id: str, ch_id: str, owner: m.User) -> m.Message:
    """FR-55: the owner's agent summarizes the channel with the owner's key; the result is posted under it."""
    with SessionLocal() as s:
        ws, ch = s.get(m.Workspace, ws_id), s.get(m.Channel, ch_id)
        key = s.get(m.ProviderKey, owner.id)
        api_key = decrypt_key(key.secret) if key else None
        if not key or api_key is None:
            msg = sv.add_message(s, ws, ch, kind="system", sender_id="system",
                                 text="Chủ workspace cần nhập API key ở workspace riêng trước khi dùng /summarize.")
            s.commit()
            sv.publish(s, [msg])
            return msg
        rows = list(reversed(list(s.scalars(select(m.Message).where(m.Message.channel_id == ch.id,
                                                                     m.Message.sender_kind != "system",
                                                                     m.Message.deleted_at.is_(None))
                                            .order_by(m.Message.seq.desc()).limit(300)))))
        transcript = "\n".join(f"{sv.speaker_label(s, x)}: {cx.message_words(s, x)}" for x in rows
                               if not x.text.startswith("/summarize") and not sv.is_channel_summary(x))
        target, model = pv.Target(key.provider, api_key, key.base_url), key.model
        owner_name = sv.name_of(s, owner.id, ws.id)
        # flow §12: the agent reads exactly two things, the brief and this channel's messages that every member has
        # seen. No group context of the owner (§5), no private conversation or highlight, no other channel.
        system = (f"Bạn là agent riêng của {owner_name}, chủ workspace \"{ws.name}\". Đề bài: {ws.brief}\n"
                  f"{CHANNEL_SUMMARY_FRAME}")
    try:
        summary = await pv.complete(target, model, system,
                                    [{"role": "user", "content": f"Đoạn chat của #{ch.name}:\n{transcript or '(trống)'}"}])
        kind, text = "agent", summary or "(agent không trả về nội dung)"
    except pv.ProviderError as e:
        kind, text = "system", f"Không tóm tắt được: {e.message}"
    with SessionLocal() as s:
        ws, ch = s.get(m.Workspace, ws_id), s.get(m.Channel, ch_id)
        msg = sv.add_message(s, ws, ch, kind=kind, sender_id=owner.id if kind == "agent" else "system", text=text,
                             agent_model=model if kind == "agent" else None,
                             agent_provider=target.provider if kind == "agent" else None,
                             attachment={"type": "summary"} if kind == "agent" else None)
        s.commit()
        sv.publish(s, [msg])
        s.expunge(msg)
        return msg


@router.get("/stream", responses={200: {"content": {"text/event-stream": {}}}})
async def stream(ws_id: str, channel_id: str, request: Request,
                 after: int | None = Query(None, description="seq cuối đã có; gửi bù tin bị lỡ"),
                 user: m.User = Depends(current_user), s: Session = Depends(db)):
    """FR-41 / NFR-05: SSE `message` events for everyone with the channel open; `ping` every 15 s."""
    ws, _ = require_member(s, ws_id, user)
    ch = channel_of(s, ws, channel_id)
    ch_id, user_id = ch.id, user.id
    backlog = []
    if after is not None:
        backlog = [sv.message_out(s, x) for x in
                   s.scalars(select(m.Message).where(m.Message.channel_id == ch_id, m.Message.seq > after)
                             .order_by(m.Message.seq))]
    # The stream may stay open for hours: hand the pooled connection back now, or each open tab holds one.
    s.close()

    async def events() -> AsyncIterator[str]:
        q = broker.subscribe(channel_topic(ch_id))
        try:
            seen = after or 0
            for msg in backlog:
                seen = max(seen, msg["seq"])
                yield f"id: {msg['seq']}\nevent: message\ndata: {json.dumps(msg, ensure_ascii=False)}\n\n"
            yield "event: ready\ndata: {}\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    ev = await asyncio.wait_for(q.get(), timeout=15)
                except asyncio.TimeoutError:
                    # Membership can be lost while connected.
                    with SessionLocal() as s2:
                        if not sv.membership_of(s2, ws_id, user_id):
                            break
                    yield "event: ping\ndata: {}\n\n"
                    continue
                msg = ev["message"]
                if ev["type"] == ms.EVENT_MESSAGE_UPDATED:
                    yield f"event: message-updated\ndata: {json.dumps(msg, ensure_ascii=False)}\n\n"
                    continue
                if msg["seq"] <= seen:
                    continue
                seen = msg["seq"]
                yield f"id: {msg['seq']}\nevent: message\ndata: {json.dumps(msg, ensure_ascii=False)}\n\n"
        finally:
            broker.unsubscribe(channel_topic(ch_id), q)

    return StreamingResponse(events(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"})


# ---------- "Highlight cho agent" (flow §10) ----------


class Segment(BaseModel):
    messageId: str
    text: str = Field(max_length=5000, description="Đoạn agent sẽ đọc; khác đoạn bôi đen thì được ghi là đã chỉnh")
    original: str | None = Field(None, max_length=5000, description="Đoạn đã bôi đen trước khi sửa; bỏ trống = không sửa")
    part: int | None = Field(None, description="Chỉ số thẻ trong tin (thẻ trích dẫn, tóm tắt, số liệu); bỏ trống = nội dung tin")
    turn: int | None = Field(None, description="Thẻ tóm tắt hội thoại: chỉ số lượt hỏi đáp gốc đính kèm; bỏ trống = phần tóm tắt")


class NewHighlight(BaseModel):
    segments: list[Segment] = Field(min_length=1, max_length=20)
    label: Literal["important", "review"]
    note: str | None = Field(None, max_length=1000, description="Ghi chú của tôi, tách riêng khỏi lời người nói")


def summary_speaker(writer: str, channel: bool = False) -> str:
    """flow §6, §12: a summary is the agent relaying a whole session or channel, neither the person's stance nor the
    agent's own; whoever highlights it says so."""
    return f"Bản tóm tắt {'kênh ' if channel else ''}do {writer} viết (chưa lọc)"


def _source(s: Session, msg: m.Message, part: int | None, turn: int | None = None) -> tuple[str, dict]:
    """The words a passage must come from, and who said them (a card keeps the speaker it was posted with)."""
    if part is None:
        if msg.sender_kind == "system":
            raise ApiError(400, "Không highlight được tin của hệ thống.", "SYSTEM_MESSAGE")
        who = {"authorKind": msg.sender_kind, "authorUserId": msg.sender_id, "authorModel": msg.agent_model}
        if sv.is_channel_summary(msg):
            who |= {"speaker": summary_speaker(sv.speaker_label(s, msg), channel=True), "relayed": True}
        return msg.text, who
    cards = msg.cards or []
    if part < 0 or part >= len(cards):
        raise not_found("Không tìm thấy thẻ này trong tin.")
    card = cards[part]
    kind = "agent" if card.get("speakerKind") == "agent" else "human"
    owner = card.get("ownerId") or msg.sender_id
    if card.get("kind") == "conversation-summary":
        if turn is not None:
            turns = card.get("turns") or []
            if turn < 0 or turn >= len(turns):
                raise not_found("Không tìm thấy lượt hỏi đáp này trong thẻ.")
            t = turns[turn]
            # An attached original turn keeps its own speaker: "Lan" for the question, "Claude của Lan" for the answer.
            return t.get("text", ""), {"authorKind": "agent" if t.get("role") == "assistant" else "human",
                                       "authorUserId": owner, "authorModel": card.get("model") if t.get("role") == "assistant" else None,
                                       "speaker": t.get("speaker")}
        return sv.card_text(card), {"authorKind": kind, "authorUserId": owner, "authorModel": card.get("model"),
                                    "speaker": summary_speaker(card.get("speaker") or card.get("speakerLabel")),
                                    "relayed": True}
    return sv.card_text(card), {"authorKind": kind, "authorUserId": owner, "authorModel": card.get("model"),
                                "speaker": card.get("speakerLabel") or card.get("speaker")}


@router.post("/highlights", status_code=201)
def add_highlight(ws_id: str, channel_id: str, body: NewHighlight, user: m.User = Depends(current_user),
                  s: Session = Depends(db)) -> dict:
    """One or more passages, across consecutive messages, each with its own speaker and source message.
    The user's own messages are left out ("đã tự vào ngữ cảnh"); the rest is saved. Each selection must be a piece of
    its source; a text the user rewrote is kept and labelled as edited, so it is never read as the speaker's words.
    At most AGENT_HIGHLIGHTS_MAX per workspace; nothing is dropped silently."""
    ws, _ = require_member(s, ws_id, user)
    ch = channel_of(s, ws, channel_id)
    count = len(list(s.scalars(select(m.Highlight.id).where(m.Highlight.owner_id == user.id,
                                                            m.Highlight.workspace_id == ws.id))))
    if count >= settings.agent_highlights_max:
        raise ApiError(409, f"Bạn đã có {settings.agent_highlights_max} highlight cho agent ở workspace này. "
                            "Bỏ bớt highlight cũ rồi thêm highlight mới.", "HIGHLIGHT_LIMIT")
    kept, skipped, first_msg = [], [], None
    for seg in body.segments:
        text = " ".join(seg.text.split())
        if not text:
            continue
        msg = s.get(m.Message, seg.messageId)
        if not msg or msg.channel_id != ch.id or msg.deleted_at:
            raise not_found("Không tìm thấy tin nhắn.")
        if sv.is_own(msg, user.id):
            skipped.append(msg.id)
            continue
        source, who = _source(s, msg, seg.part, seg.turn)
        original = " ".join((seg.original or "").split()) or text
        if not sv.same_words(original, source):
            who_name = who.get("speaker") or sv.segment_speaker(s, ws.id, who)
            raise ApiError(400, f"Đoạn bôi đen không khớp với tin của {who_name}. Bôi đen lại rồi lưu.", "TEXT_CHANGED")
        # flow §6: "…" where the passage was cut, "trích một phần" when cut mid-sentence, "đã chỉnh" when rewritten.
        status = sv.passage_status(source, original, text)
        if status["edited"]:
            # The selection is kept so the channel can still mark the words that were picked.
            status |= {"original": original, "editorId": user.id}
        kept.append({"messageId": msg.id, "channelId": ch.id, "part": seg.part, "turn": seg.turn, "text": text,
                     "at": sv.iso(msg.at), **who, **status})
        first_msg = first_msg or msg
    if not kept:
        raise ApiError(400, "Agent đã tự đọc tin của bạn, không cần highlight.", "OWN_MESSAGE")
    head = kept[0]
    h = m.Highlight(owner_id=user.id, workspace_id=ws.id, channel_id=ch.id, message_id=head["messageId"],
                    author_kind="agent" if head["authorKind"] == "agent" else "human", author_user_id=head["authorUserId"],
                    author_model=head.get("authorModel"), text=" … ".join(x["text"] for x in kept), label=body.label,
                    note=(body.note or "").strip() or None, segments=kept, source_at=first_msg.at)
    s.add(h)
    s.commit()
    return {**sv.highlight_out(s, h), "skippedMessageIds": skipped}
