"""Idea board and brief (UC11-UC13, FR-50-FR-56, BR-05, BR-07)."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.ws import comments as cm
from app.ws import models as m
from app.ws import service as sv

COLUMNS = ("discussing", "decided", "rejected")
STATUS_TEXT = {"discussing": "Đang bàn", "decided": "Đã chốt", "rejected": "Đã loại"}


def add_item(s: Session, ws: m.Workspace, *, kind: str, body: str, by_kind: str, by_id: str, by_model: str | None = None,
             channel_id: str | None = None, message_id: str | None = None, author_label: str | None = None,
             parts: list[dict] | None = None) -> m.BoardItem:
    body = body.strip()
    if not body:
        raise ApiError(400, "Nội dung thẻ đang trống.", "EMPTY")
    if kind not in ("idea", "note"):
        raise ApiError(400, "Loại thẻ không hợp lệ.", "VALIDATION_ERROR")
    ws.board_seq = (ws.board_seq or 0) + 1
    item = m.BoardItem(
        workspace_id=ws.id, number=ws.board_seq, kind=kind, body=body[:4000],
        status="discussing" if kind == "idea" else None, created_by_kind=by_kind, created_by_id=by_id,
        created_by_model=by_model, source_channel_id=channel_id, source_message_id=message_id,
        author_label=author_label, parts=parts or None,
    )
    s.add(item)
    s.flush()
    return item


def item_by_number(s: Session, ws: m.Workspace, number: int) -> m.BoardItem:
    item = s.scalar(select(m.BoardItem).where(m.BoardItem.workspace_id == ws.id, m.BoardItem.number == number))
    if not item:
        raise ApiError(404, f"Không có thẻ #{number} trên bảng.", "NOT_FOUND")
    return item


def decide(s: Session, item: m.BoardItem, decider: m.User, decision: str, reason: str, *, role: str) -> m.BoardItem:
    """BR-07: the owner only (callers never pass an agent), reason required; a closed idea must be reopened first."""
    if role != "owner":
        raise ApiError(403, "Chỉ chủ workspace chốt hoặc loại ý.", "FORBIDDEN")
    reason = " ".join(reason.split())
    if decision not in ("decided", "rejected"):
        raise ApiError(400, "Quyết định phải là chốt hoặc loại.", "VALIDATION_ERROR")
    if item.kind != "idea":
        raise ApiError(400, f"Thẻ #{item.number} là ghi chú, không chốt hay loại được.", "NOT_AN_IDEA")
    if item.status in ("decided", "rejected"):
        raise ApiError(409, f"Ý #{item.number} {STATUS_TEXT[item.status].lower()}. Đưa về Đang bàn trước khi quyết định lại.", "ALREADY_DECIDED")
    if not reason:
        raise ApiError(400, "Chốt hoặc loại phải có lý do.", "REASON_REQUIRED")
    item.status, item.reason = decision, reason[:2000]
    item.decided_by, item.decided_at = decider.id, m.now()
    return item


SOURCES_MAX = 20


def _source_messages(s: Session, ws: m.Workspace, message_ids: list[str]) -> list[m.Message]:
    if len(message_ids) > SOURCES_MAX:
        raise ApiError(400, f"Chọn tối đa {SOURCES_MAX} tin để viết thành ý chốt.", "VALIDATION_ERROR")
    found = []
    for message_id in dict.fromkeys(message_ids):
        msg = s.get(m.Message, message_id)
        if not msg or msg.workspace_id != ws.id or msg.sender_kind == "system" or msg.deleted_at:
            raise ApiError(404, "Không tìm thấy tin được chọn trong workspace này.", "NOT_FOUND")
        found.append(msg)
    return found


def write_decision(s: Session, ws: m.Workspace, owner: m.User, *, role: str, body: str, reason: str | None,
                   source_message_ids: list[str] | None = None) -> m.BoardItem:
    """The owner writes a decided idea straight onto the board, in their own words or rewritten from members' messages,
    which stay linked and credited."""
    if role != "owner":
        raise ApiError(403, "Chỉ chủ workspace chốt hoặc loại ý.", "FORBIDDEN")
    sources = _source_messages(s, ws, source_message_ids or [])
    label = None
    if sources:
        speakers = " và ".join(dict.fromkeys(sv.speaker_label(s, x) for x in sources))
        label = f"{sv.name_of(s, owner.id, ws.id)} viết lại từ tin của {speakers}"
    first = sources[0] if sources else None
    item = add_item(s, ws, kind="idea", body=body, by_kind="human", by_id=owner.id, author_label=label,
                    channel_id=first.channel_id if first else None, message_id=first.id if first else None)
    clean_reason = " ".join((reason or "").split())
    item.status, item.reason = "decided", clean_reason[:2000] or None
    item.decided_by, item.decided_at = owner.id, m.now()
    return item


def reopen(s: Session, item: m.BoardItem, owner: m.User, reason: str, *, role: str) -> m.BoardItem:
    """The owner puts a decided or rejected idea back into discussion; the undone decision is kept as history."""
    if role != "owner":
        raise ApiError(403, "Chỉ chủ workspace đưa ý về Đang bàn.", "FORBIDDEN")
    reason = " ".join(reason.split())
    if item.kind != "idea" or item.status not in ("decided", "rejected"):
        raise ApiError(409, "Chỉ đưa về Đang bàn được ý đã chốt hoặc đã loại.", "INVALID_TRANSITION")
    if not reason:
        raise ApiError(400, "Đưa ý về Đang bàn phải có lý do.", "REASON_REQUIRED")
    idea_by_task = idea_numbers_by_task(s, item.workspace_id)
    unfinished = [t.number for t in s.scalars(select(m.Task).where(
        m.Task.workspace_id == item.workspace_id, m.Task.status != "done").order_by(m.Task.number))
        if idea_by_task.get(t.id) == item.number]
    if unfinished:
        names = ", ".join(f"việc {n}" for n in unfinished)
        raise ApiError(409, f"Ý #{item.number} còn việc chưa xong ({names}). Hoàn thành hoặc xóa các việc đó trước.",
                       "IDEA_HAS_OPEN_TASKS")
    s.add(m.IdeaReopening(
        workspace_id=item.workspace_id, item_id=item.id, previous_status=item.status, previous_reason=item.reason,
        previous_decided_by=item.decided_by, previous_decided_at=item.decided_at, reason=reason[:2000],
        reopened_by=owner.id))
    item.status, item.reason = "discussing", None
    item.decided_by, item.decided_at = None, None
    return item


def _require_discussing(item: m.BoardItem) -> None:
    """Comments change only while the idea is in discussion; once decided or rejected they are read-only."""
    if item.kind != "idea" or item.status != "discussing":
        raise ApiError(409, f"Chỉ bình luận khi ý đang bàn; #{item.number} không ở cột đó.", "IDEA_NOT_DISCUSSING")


def comment_on_idea(s: Session, item: m.BoardItem, author: m.User, body: str, parent_id: int | None = None) -> None:
    _require_discussing(item)
    cm.create_comment(s, item.workspace_id, item.id, author.id, body, parent_id)


def update_idea_comment(s: Session, item: m.BoardItem, comment_id: int, actor: m.User, body: str) -> None:
    _require_discussing(item)
    comment = cm.get_comment(s, item.id, comment_id)
    if comment.author_id != actor.id:
        raise ApiError(403, "Chỉ người viết sửa được bình luận.", "FORBIDDEN")
    cm.update_comment(comment, body)


def delete_idea_comment(s: Session, item: m.BoardItem, comment_id: int, actor: m.User, *, role: str) -> None:
    _require_discussing(item)
    comment = cm.get_comment(s, item.id, comment_id)
    if comment.author_id != actor.id and role != "owner":
        raise ApiError(403, "Chỉ người viết hoặc chủ workspace xóa được bình luận.", "FORBIDDEN")
    cm.delete_comment(comment)


def mark_idea_read(s: Session, item: m.BoardItem, user_id: str) -> None:
    newest = s.scalar(select(func.max(m.Comment.id)).where(m.Comment.target_id == item.id))
    if newest is None:
        return
    read = s.get(m.IdeaRead, (item.id, user_id))
    if read:
        read.last_comment_id = max(read.last_comment_id, newest)
    else:
        s.add(m.IdeaRead(item_id=item.id, user_id=user_id, last_comment_id=newest))


def _reopenings_by_item(s: Session, ws: m.Workspace) -> dict[str, list[dict]]:
    rows = s.scalars(select(m.IdeaReopening).where(m.IdeaReopening.workspace_id == ws.id)
                     .order_by(m.IdeaReopening.id))
    grouped: dict[str, list[dict]] = {}
    for r in rows:
        grouped.setdefault(r.item_id, []).append({
            "previousStatus": r.previous_status, "previousReason": r.previous_reason,
            "previousDeciderName": sv.name_of(s, r.previous_decided_by, ws.id) if r.previous_decided_by else None,
            "previousDecidedAt": sv.iso(r.previous_decided_at), "reason": r.reason,
            "reopenerName": sv.name_of(s, r.reopened_by, ws.id), "at": sv.iso(r.at)})
    return grouped


def idea_numbers_by_task(s: Session, workspace_id: str) -> dict[str, int | None]:
    """The idea each task carries out: its own, or else that of the nearest task above it."""
    tasks = {t.id: t for t in s.scalars(select(m.Task).where(m.Task.workspace_id == workspace_id))}

    def find(task: m.Task | None) -> int | None:
        while task and task.idea_number is None:
            task = tasks.get(task.parent_id)
        return task.idea_number if task else None

    return {task_id: find(task) for task_id, task in tasks.items()}


def require_decided_idea(s: Session, ws: m.Workspace, number: int) -> m.BoardItem:
    """A task carries out an idea only once the owner has decided it."""
    item = item_by_number(s, ws, number)
    if item.kind != "idea" or item.status != "decided":
        raise ApiError(409, f"Chỉ tạo việc từ ý đã chốt; #{number} chưa phải ý đã chốt.", "IDEA_NOT_DECIDED")
    return item


def tasks_by_idea(s: Session, ws: m.Workspace) -> dict[int, list[dict]]:
    """The tasks that carry out each decided idea, so the board and the brief show how far the work went."""
    rows: dict[int, list[dict]] = {}
    tasks = s.scalars(select(m.Task).where(m.Task.workspace_id == ws.id, m.Task.idea_number.is_not(None))
                      .order_by(m.Task.number))
    for t in tasks:
        rows.setdefault(t.idea_number, []).append({"number": t.number, "body": t.body, "status": t.status})
    return rows


def _progress(tasks: list[dict]) -> dict:
    return {"total": len(tasks), "done": sum(1 for t in tasks if t["status"] == "done")}


def _with_tasks(out: dict, tasks: list[dict] | None) -> dict:
    if tasks is not None:
        out["tasks"], out["progress"] = tasks, _progress(tasks)
    return out


def board(s: Session, ws: m.Workspace, viewer_id: str) -> dict:
    items = list(s.scalars(select(m.BoardItem).where(m.BoardItem.workspace_id == ws.id).order_by(m.BoardItem.number)))
    ideas = [i for i in items if i.kind == "idea"]
    linked = tasks_by_idea(s, ws)
    comments = cm.list_comments_by_target(s, ws.id)
    reopenings = _reopenings_by_item(s, ws)
    read_up_to = dict(s.execute(select(m.IdeaRead.item_id, m.IdeaRead.last_comment_id)
                                .where(m.IdeaRead.user_id == viewer_id)).all())

    def item_out(i: m.BoardItem) -> dict:
        thread = comments.get(i.id, [])
        written = [c for c in thread if not c["isDeleted"]]
        has_unread = any(c["authorId"] != viewer_id and c["id"] > read_up_to.get(i.id, 0) for c in written)
        out = {**sv.board_item_out(s, i), "comments": thread, "commentCount": len(written), "hasUnread": has_unread,
               "reopenings": reopenings.get(i.id, [])}
        return _with_tasks(out, linked.get(i.number, []) if i.status == "decided" else None)

    return {
        # FR-50: three columns, the rejected one stays visible.
        "columns": [{"status": st, "title": STATUS_TEXT[st],
                     "items": [item_out(i) for i in ideas if i.status == st]} for st in COLUMNS],
        "notes": [sv.board_item_out(s, i) for i in items if i.kind == "note"],
    }


# ---------- brief (FR-56) ----------


def build_brief(s: Session, ws: m.Workspace) -> dict:
    items = list(s.scalars(select(m.BoardItem).where(m.BoardItem.workspace_id == ws.id).order_by(m.BoardItem.number)))
    ideas = [i for i in items if i.kind == "idea"]
    row = lambda i: {"number": i.number, "body": i.body, "reason": i.reason, "authorName": sv.board_author(s, i),  # noqa: E731
                     "deciderName": sv.name_of(s, i.decided_by, ws.id) if i.decided_by else None}
    members = len(sv.team(s, ws))
    linked = tasks_by_idea(s, ws)
    return {
        "title": ws.name, "brief": ws.brief, "memberCount": members,
        "decided": [_with_tasks(row(i), linked.get(i.number, [])) for i in ideas if i.status == "decided"],
        "rejected": [row(i) for i in ideas if i.status == "rejected"],
        "discussing": [row(i) for i in ideas if i.status == "discussing"],
        "notes": [row(i) for i in items if i.kind == "note"],
    }


def _lower_first(text: str | None) -> str:
    return text[:1].lower() + text[1:] if text else ""


def _reason_text(row: dict) -> str:
    return f" Vì {_lower_first(row['reason'])}" if row.get("reason") else ""


def _progress_text(row: dict) -> str:
    progress = row.get("progress")
    if not progress or not progress["total"]:
        return ""
    return f" (việc: xong {progress['done']}/{progress['total']})"


def brief_markdown(b: dict, built_at: str, built_by: str | None) -> str:
    source = f"Dựng lúc {built_at} bởi {built_by}" if built_by else f"Cập nhật lúc {built_at} theo bảng chốt ý"
    lines = [f"# {b['title']}", "", f"> Đề bài: {b['brief']}", "",
             f"_{source}, từ {b['memberCount']} thành viên và agent riêng của họ._", ""]

    def section(heading: str, rows: list[str]) -> None:
        lines.extend([f"## {heading}", "", *(rows or ["_(không có)_"]), ""])

    section("Đã chốt", [f"- **#{r['number']} {r['body']}**.{_reason_text(r)}{_progress_text(r)}" for r in b["decided"]])
    section("Đã loại", [f"- #{r['number']} {r['body']}. Vì {_lower_first(r['reason'])}" for r in b["rejected"]])
    section("Còn đang bàn", [f"- #{r['number']} {r['body']}" for r in b["discussing"]])
    section("Ghi chú", [f"- {r['body']}" for r in b["notes"]])
    return "\n".join(lines).rstrip() + "\n"


def snapshot_brief(s: Session, ws: m.Workspace, owner: m.User) -> m.Brief:
    data = build_brief(s, ws)
    at = m.now()
    br = m.Brief(workspace_id=ws.id, built_by=owner.id, built_at=at, data=data,
                 markdown=brief_markdown(data, at.strftime("%d/%m/%Y %H:%M UTC"), owner.display_name))
    s.add(br)
    s.flush()
    return br


def brief_out(s: Session, br: m.Brief) -> dict:
    return {"id": br.id, "workspaceId": br.workspace_id, "builtAt": sv.iso(br.built_at),
            "builtBy": sv.user_out(s.get(m.User, br.built_by)) if s.get(m.User, br.built_by) else None,
            **br.data, "markdown": br.markdown}


def live_brief_out(s: Session, ws: m.Workspace) -> dict:
    """The brief as the board stands now: every member sees each decision as soon as the owner makes it."""
    data = build_brief(s, ws)
    at = m.now()
    return {"id": f"live-{ws.id}", "workspaceId": ws.id, "builtAt": sv.iso(at), "builtBy": None, "isLive": True,
            **data, "markdown": brief_markdown(data, at.strftime("%d/%m/%Y %H:%M UTC"), None)}
