# Fills the idea board and the task board so every column, state and lock can be shown.
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ws import models as m
from app.ws import tasks as tk

from .actor import Actor, SeedClock
from .channel_story import Cast


def _idea(cast: Cast, role: str, body: str, kind: str = "idea") -> int:
    """Add a card with /idea or /note and return its number from the receipt."""
    replies = cast.actor(role).post(cast.workspace_id, "chung", f"/{kind} {cast.text(body)}")
    return replies[1]["attachment"]["number"]


def _comment(session: Session, cast: Cast, role: str, number: int, text: str, parent_id: int | None = None) -> int:
    SeedClock.advance(minutes=11)
    path = f"/workspaces/{cast.workspace_id}/board/{number}/comments"
    cast.actor(role).call("POST", path, {"text": cast.text(text), "parentId": parent_id})
    return session.scalars(select(m.Comment.id).order_by(m.Comment.id.desc())).first()


def _discuss(session: Session, cast: Cast, number: int) -> None:
    path = f"/workspaces/{cast.workspace_id}/board/{number}"
    question = _comment(session, cast, "C", number, "Sửa TF-04 có đụng vào luồng gửi tin trong kênh không?")
    _comment(session, cast, "B", number, "Ô soạn của chat riêng tách khỏi ô soạn trong kênh, nhưng vẫn nên chạy smoke gửi tin.", question)
    draft = _comment(session, cast, "O", number, "Vậy sửa xong chạy lại UC04 là đủ.")
    cast.owner.call("PATCH", f"{path}/comments/{draft}",
                    {"text": "Vậy sửa xong chạy lại cả UC04 và UC17, vì cùng liên quan mất mạng."})
    cast.owner.call("POST", f"{path}/read")
    _comment(session, cast, "A", number, "Mình thêm ca mất mạng trước khi gửi để so sánh, ca đó hiện đang đạt.")


def fill_idea_board(session: Session, cast: Cast, messages: dict[str, dict]) -> dict[str, int]:
    owner, workspace = cast.owner, cast.workspace_id
    SeedClock.next_session()
    numbers = {
        "nightly": _idea(cast, "B", "Chạy toàn bộ bài e2e hằng đêm trên CI"),
        "manual": _idea(cast, "A", "Tuần nộp bài chỉ kiểm tay, tạm bỏ tự động"),
        "defect": _idea(cast, "O", "Sửa TF-04 trước, các lỗi Thấp để sau khi nộp"),
        "mutation": _idea(cast, "C", "Thêm kiểm thử đột biến cho add_highlight để đo chất lượng unit test"),
        "flaky": _idea(cast, "B", "Tách bài chập chờn sang một job riêng"),
    }
    owner.say(workspace, "chung", f"/decide #{numbers['nightly']} chốt Chạy tay không đủ cho gần hai trăm bài")
    owner.say(workspace, "chung", f"/decide #{numbers['manual']} loại Mất khả năng kiểm hồi quy sau mỗi lần sửa")
    owner.say(workspace, "chung", f"/decide #{numbers['flaky']} chốt Giữ pipeline chính đáng tin")
    SeedClock.advance(hours=5)
    owner.call("POST", f"/workspaces/{workspace}/board/{numbers['flaky']}/reopen",
               {"reason": "Cần thống nhất thời hạn cách ly, kẻo bài lỗi thật bị bỏ quên"})
    _discuss(session, cast, numbers["defect"])

    owner.call("POST", f"/workspaces/{workspace}/board/decisions",
               {"body": "Mỗi bản vá lỗi đi kèm một bài test tái hiện đúng lỗi đó", "reason": "Chặn lỗi cũ quay lại",
                "sourceMessageIds": [messages["rule"]["id"]]})
    owner.say(workspace, "chung", "/pin", replyToId=messages["risk"]["id"])
    _idea(cast, "O", "Mức lỗi: Nghiêm trọng, Cao, Trung bình, Thấp. Severity khác priority", "note")
    _idea(cast, "B", "Chạy e2e: pnpm test:e2e trong thư mục web_ui", "note")
    owner.say(workspace, "chung", "/brief")
    return numbers


def _add_task(cast: Cast, body: str, role: str | None = None, *, parent: int | None = None,
              due_in: timedelta | None = None, idea: int | None = None) -> int:
    SeedClock.advance(minutes=6)
    # Deadlines are read against real time, because that is what the person watching the demo sees.
    due = (datetime.now(timezone.utc) + due_in).isoformat() if due_in is not None else None
    created = cast.owner.call("POST", f"/workspaces/{cast.workspace_id}/tasks", {
        "body": body, "assigneeId": cast.actor(role).id if role else None, "parentNumber": parent, "dueAt": due,
        "ideaNumber": idea})
    return created["number"]


def _set_status(cast: Cast, role: str, number: int, status: str) -> None:
    SeedClock.advance(minutes=25)
    actor: Actor = cast.actor(role)
    actor.call("PUT", f"/workspaces/{cast.workspace_id}/tasks/{number}/status", {"status": status})


def fill_task_board(session: Session, cast: Cast, ideas: dict[str, int]) -> None:
    tasks = f"/workspaces/{cast.workspace_id}/tasks"
    plan = _add_task(cast, "Viết Test Plan kèm tiêu chí vào và tiêu chí ra", "O")
    _set_status(cast, "O", plan, "done")
    black_box = _add_task(cast, "Kiểm thử hộp đen UC01 đến UC19", due_in=timedelta(days=6))
    design = _add_task(cast, "Thiết kế ca giá trị biên và bảng quyết định", "A", parent=black_box)
    _set_status(cast, "A", design, "doing")
    sign_in = _add_task(cast, "Biên mã đăng nhập: 9 phút 59, 10 phút và 10 phút 01", "A", parent=design)
    _set_status(cast, "A", sign_in, "done")
    _add_task(cast, "Biên giới hạn highlight riêng: 199, 200 và 201", parent=design)
    unit = _add_task(cast, "Unit test add_highlight đạt 100% độ phủ nhánh", "C")
    _set_status(cast, "C", unit, "doing")
    _add_task(cast, "Cấu hình job e2e chạy hằng đêm", "B", idea=ideas["nightly"])
    _add_task(cast, "Gắn kết quả lượt chạy đêm vào báo cáo", idea=ideas["nightly"])
    fix = _add_task(cast, "Sửa TF-04: giữ câu hỏi trong ô soạn khi gửi lỗi", "B", due_in=timedelta(days=-2))
    _set_status(cast, "B", fix, "doing")
    _add_task(cast, "Nộp Test Summary Report", "O", due_in=timedelta(hours=20))
    exit_criteria = _add_task(cast, "Chốt tiêu chí ra với giảng viên", "O")
    cast.owner.call("PUT", f"{tasks}/{exit_criteria}/lock", {"locked": True})
    cast.actor("A").call("POST", f"{tasks}/{design}/comments", {"text": "Xong phần đăng nhập, còn bảng của /decide."})
    cast.actor("B").call("POST", f"{tasks}/{sign_in}/comments", {"text": "Nhớ kèm ảnh thông báo hết hạn."})


def announce_overdue_tasks(session: Session) -> None:
    """Posts the notice the deadline watcher would have posted, so a running server does not repeat it."""
    SeedClock.advance(minutes=2)
    tk.notify_overdue(session, datetime.now(timezone.utc))
    session.commit()
