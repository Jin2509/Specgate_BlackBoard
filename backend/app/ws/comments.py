"""Members' written notes under an idea still in discussion or under a subtask."""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.ws import models as m
from app.ws import service as sv

BODY_MAX_LENGTH = 1000


def create_comment(s: Session, workspace_id: str, target_id: str, author_id: str, body: str) -> m.Comment:
    text = body.strip()
    if not text:
        raise ApiError(400, "Ghi chú đang trống.", "EMPTY")
    if len(text) > BODY_MAX_LENGTH:
        raise ApiError(400, f"Ghi chú tối đa {BODY_MAX_LENGTH} ký tự.", "TOO_LONG")
    comment = m.Comment(workspace_id=workspace_id, target_id=target_id, author_id=author_id, body=text)
    s.add(comment)
    s.flush()
    return comment


def list_comments_by_target(s: Session, workspace_id: str) -> dict[str, list[dict]]:
    """Every note of a workspace in one query, oldest first, keyed by the idea or task it is under."""
    rows = s.scalars(select(m.Comment).where(m.Comment.workspace_id == workspace_id).order_by(m.Comment.id))
    grouped: dict[str, list[dict]] = {}
    for row in rows:
        grouped.setdefault(row.target_id, []).append(
            {"id": row.id, "authorName": sv.name_of(s, row.author_id, workspace_id), "text": row.body,
             "at": sv.iso(row.at)})
    return grouped


def delete_comments(s: Session, target_ids: list[str]) -> None:
    s.execute(delete(m.Comment).where(m.Comment.target_id.in_(target_ids)))
