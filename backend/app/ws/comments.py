"""Members' comments under an idea in discussion and their notes under a subtask."""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.ws import models as m
from app.ws import service as sv

BODY_MAX_LENGTH = 1000


def _clean_body(body: str) -> str:
    text = body.strip()
    if not text:
        raise ApiError(400, "Nội dung đang trống.", "EMPTY")
    if len(text) > BODY_MAX_LENGTH:
        raise ApiError(400, f"Tối đa {BODY_MAX_LENGTH} ký tự.", "TOO_LONG")
    return text


def get_comment(s: Session, target_id: str, comment_id: int) -> m.Comment:
    comment = s.get(m.Comment, comment_id)
    if not comment or comment.target_id != target_id or comment.deleted_at:
        raise ApiError(404, "Không tìm thấy bình luận.", "NOT_FOUND")
    return comment


def create_comment(s: Session, workspace_id: str, target_id: str, author_id: str, body: str,
                   parent_id: int | None = None) -> m.Comment:
    text = _clean_body(body)
    if parent_id is not None and get_comment(s, target_id, parent_id).parent_id is not None:
        raise ApiError(400, "Chỉ trả lời được một cấp.", "REPLY_TOO_DEEP")
    comment = m.Comment(workspace_id=workspace_id, target_id=target_id, author_id=author_id, body=text,
                        parent_id=parent_id)
    s.add(comment)
    s.flush()
    return comment


def list_comments_by_target(s: Session, workspace_id: str) -> dict[str, list[dict]]:
    """Every comment of a workspace in one query, oldest first, keyed by the idea or task it is under.
    A deleted comment is listed, without its words, only while replies still hang from it."""
    rows = list(s.scalars(select(m.Comment).where(m.Comment.workspace_id == workspace_id).order_by(m.Comment.id)))
    replied_to = {row.parent_id for row in rows if row.parent_id and not row.deleted_at}
    grouped: dict[str, list[dict]] = {}
    for row in rows:
        if row.deleted_at and row.id not in replied_to:
            continue
        grouped.setdefault(row.target_id, []).append(
            {"id": row.id, "parentId": row.parent_id, "authorId": row.author_id,
             "authorName": sv.name_of(s, row.author_id, workspace_id), "text": row.body, "at": sv.iso(row.at),
             "isEdited": row.edited_at is not None, "isDeleted": row.deleted_at is not None})
    return grouped


def update_comment(comment: m.Comment, body: str) -> None:
    text = _clean_body(body)
    if text != comment.body:
        comment.body, comment.edited_at = text, m.now()


def delete_comment(comment: m.Comment) -> None:
    """Keep the row so its replies keep their place, but drop the words."""
    comment.body, comment.deleted_at = "", m.now()


def delete_comments(s: Session, target_ids: list[str]) -> None:
    s.execute(delete(m.Comment).where(m.Comment.target_id.in_(target_ids)))
