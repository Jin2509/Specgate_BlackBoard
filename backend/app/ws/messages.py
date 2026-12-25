"""Lets a person rewrite or take back what they posted in a channel.

A deleted message keeps its row, so `seq` is never reused and replies keep their place, but its words, cards and file
text are dropped. Highlights, board cards and summaries made from it earlier are snapshots and stay as they are.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.ws import commands as cmd
from app.ws import models as m
from app.ws import service as sv
from app.ws.realtime import broker, channel_topic, workspace_topic

EVENT_MESSAGE_UPDATED = "channel.message.updated"


def get_message(s: Session, ch: m.Channel, message_id: str) -> m.Message:
    msg = s.get(m.Message, message_id)
    if not msg or msg.channel_id != ch.id or msg.deleted_at:
        raise ApiError(404, "Không tìm thấy tin nhắn.", "NOT_FOUND")
    return msg


def update_message(s: Session, ws: m.Workspace, msg: m.Message, user_id: str, text: str) -> None:
    """Only a person's own words can be rewritten: never an agent's, and editing never runs a command."""
    if msg.sender_kind != "human" or msg.sender_id != user_id:
        raise ApiError(403, "Bạn chỉ sửa được tin do chính mình viết.", "FORBIDDEN")
    if msg.attachment:
        raise ApiError(409, "Tin gửi file không sửa được. Bạn có thể xoá và gửi lại.", "NOT_EDITABLE")
    if cmd.parse(msg.text):
        raise ApiError(409, "Lệnh đã chạy nên không sửa được tin này. Bạn có thể xoá tin.", "NOT_EDITABLE")
    clean = text.strip()
    if not clean and not msg.cards:
        raise ApiError(400, "Tin nhắn đang trống.", "EMPTY")
    if cmd.parse(clean):
        raise ApiError(400, "Sửa tin không chạy được lệnh. Gửi lệnh bằng một tin mới.", "COMMAND_IN_EDIT")
    if clean == msg.text:
        return
    names = [t["user"]["displayName"] for t in sv.team(s, ws)]
    msg.text, msg.body, msg.edited_at = clean, sv.to_segments(clean, names) if clean else [], m.now()


def delete_message(s: Session, msg: m.Message, user_id: str) -> None:
    """A person deletes their own message; the owner of an agent also deletes what that agent posted."""
    if msg.sender_kind == "system" or msg.sender_id != user_id:
        raise ApiError(403, "Bạn chỉ xoá được tin của chính mình.", "FORBIDDEN")
    msg.text, msg.body, msg.attachment, msg.cards, msg.deleted_at = "", [], None, None, m.now()
    _forget_sends(s, msg.id, user_id)


def _forget_sends(s: Session, message_id: str, user_id: str) -> None:
    """A private highlight whose card was deleted no longer counts as sent there."""
    for highlight in s.scalars(select(m.PrivateHighlight).where(m.PrivateHighlight.owner_id == user_id)):
        kept = [send for send in highlight.sends or [] if send.get("messageId") != message_id]
        if len(kept) != len(highlight.sends or []):
            highlight.sends = kept


def publish_update(s: Session, msg: m.Message) -> None:
    """Call after commit. Open channels redraw the message; rails recount what is unread."""
    broker.publish(channel_topic(msg.channel_id), {"type": EVENT_MESSAGE_UPDATED, "message": sv.message_out(s, msg)})
    broker.publish(workspace_topic(msg.workspace_id), {"type": sv.EVENT_CHANNEL_ACTIVITY,
                                                       "workspaceId": msg.workspace_id, "channelId": msg.channel_id})
