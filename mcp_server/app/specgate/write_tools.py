# Declares the optional write tools a harness gets when MCP_WRITE_TOOLS is on and the token carries the write scope.
from typing import Annotated, Literal

from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.types import ToolAnnotations
from pydantic import Field

from app.specgate import shapes
from app.specgate.client import BackendError, backend, segment

WRITES = ToolAnnotations(
    readOnlyHint=False,
    destructiveHint=False,
    idempotentHint=False,
    openWorldHint=False,
)
COMMAND_PREFIX = "/"


def _message_text(text: str | None) -> str:
    """A person's words for the channel. A leading slash would run a command such as /decide under the caller's name,
    so the harness may never send one (BR-47)."""
    words = (text or "").strip()
    if words.startswith(COMMAND_PREFIX):
        raise BackendError(
            400,
            "COMMAND_NOT_ALLOWED",
            "Không gửi lệnh bắt đầu bằng / qua MCP. Lệnh như /decide, /brief, /task chỉ chạy khi bạn tự gõ trên website.",
        )
    return words


def _channel_path(workspace_id: str, channel: str) -> str:
    return f"/workspaces/{segment(workspace_id, 'workspaceId')}/channels/{segment(channel, 'channel')}/messages"


def _find_turn(conversation: dict, turn_id: str) -> dict:
    turn = next(
        (t for t in conversation.get("turns") or [] if t.get("id") == turn_id), None
    )
    if not turn or turn.get("role") != "assistant" or turn.get("error"):
        raise BackendError(
            404,
            "NOT_FOUND",
            "Không tìm thấy câu trả lời này trong hội thoại. Dùng turnId lấy từ ask_personal_agent.",
        )
    return turn


def register(mcp: MCPServer) -> None:
    """Attach the six write tools. Each call runs under the caller's token, so the backend keeps every permission."""

    @mcp.tool(
        name="post_channel_message",
        annotations=WRITES,
        description="Gửi một tin vào kênh, hiện dưới tên bạn. Tin bắt đầu bằng / bị từ chối, nên công cụ này không "
        "chạy được /decide, /brief hay /task.",
    )
    async def post_channel_message(
        ctx: Context,
        workspaceId: Annotated[str, Field(description="id workspace")],
        channel: Annotated[str, Field(description="id hoặc tên kênh, ví dụ chung")],
        text: Annotated[str, Field(description="nội dung tin, không bắt đầu bằng /")],
    ) -> str:
        words = _message_text(text)
        if not words:
            raise BackendError(400, "EMPTY", "Tin nhắn đang trống.")
        data = await backend.call(
            ctx, "POST", _channel_path(workspaceId, channel), json={"text": words}
        )
        return shapes.fit(shapes.posted(data))

    @mcp.tool(
        name="create_board_item",
        annotations=WRITES,
        description="Thêm một ý vào cột Đang bàn, hoặc một ghi chú, trên bảng ý tưởng. Ý được ghi là bạn đưa lên. "
        "Chốt, loại hay chuyển ý sang Đang bàn vẫn phải làm trên website.",
    )
    async def create_board_item(
        ctx: Context,
        workspaceId: Annotated[str, Field(description="id workspace")],
        body: Annotated[str, Field(description="nội dung ý hoặc ghi chú")],
        kind: Annotated[
            Literal["idea", "note"], Field(description="idea hoặc note")
        ] = "idea",
    ) -> str:
        item = await backend.call(
            ctx,
            "POST",
            f"/workspaces/{segment(workspaceId, 'workspaceId')}/board",
            json={"kind": kind, "body": body},
        )
        return shapes.fit(shapes.board_item(item))

    @mcp.tool(
        name="create_task",
        annotations=WRITES,
        description="Tạo một việc trên bảng phân công. Chỉ chủ workspace làm được, đúng như trên website; bỏ trống "
        "người phụ trách thì việc chờ thành viên nhận.",
    )
    async def create_task(
        ctx: Context,
        workspaceId: Annotated[str, Field(description="id workspace")],
        body: Annotated[str, Field(description="mô tả việc, tối đa 2.000 ký tự")],
        assigneeId: Annotated[
            str | None, Field(description="id người phụ trách, lấy từ get_workspace")
        ] = None,
        parentNumber: Annotated[
            int | None, Field(description="số của việc cha")
        ] = None,
        dueAt: Annotated[
            str | None, Field(description="hạn chót ISO 8601 có múi giờ")
        ] = None,
    ) -> str:
        payload = {
            "body": body,
            "assigneeId": assigneeId,
            "parentNumber": parentNumber,
            "dueAt": dueAt,
        }
        task = await backend.call(
            ctx,
            "POST",
            f"/workspaces/{segment(workspaceId, 'workspaceId')}/tasks",
            json={k: v for k, v in payload.items() if v is not None},
        )
        return shapes.fit(shapes.tasks({"tasks": [task]}))

    @mcp.tool(
        name="set_task_status",
        annotations=WRITES,
        description="Đổi trạng thái một việc sang todo, doing hoặc done. Người phụ trách đổi được việc của mình; "
        "chủ workspace đổi được mọi việc khi bảng không khóa.",
    )
    async def set_task_status(
        ctx: Context,
        workspaceId: Annotated[str, Field(description="id workspace")],
        number: Annotated[int, Field(description="số của việc, lấy từ list_tasks")],
        status: Annotated[
            Literal["todo", "doing", "done"], Field(description="todo, doing hoặc done")
        ],
    ) -> str:
        task = await backend.call(
            ctx,
            "PUT",
            f"/workspaces/{segment(workspaceId, 'workspaceId')}/tasks/{number}/status",
            json={"status": status},
        )
        return shapes.fit(shapes.tasks({"tasks": [task]}))

    @mcp.tool(
        name="ask_personal_agent",
        annotations=WRITES,
        description="Hỏi agent riêng của bạn bằng key bạn đã nhập trên website. Câu hỏi tạo một hội thoại mới trong "
        "workspace riêng; câu trả lời về một lần khi xong. Gắn workspaceId để agent đọc ngữ cảnh nhóm đó.",
    )
    async def ask_personal_agent(
        ctx: Context,
        question: Annotated[str, Field(description="câu hỏi cho agent riêng")],
        workspaceId: Annotated[
            str | None, Field(description="workspace chung làm ngữ cảnh")
        ] = None,
    ) -> str:
        link = (
            {"workspaceId": segment(workspaceId, "workspaceId")} if workspaceId else {}
        )
        conversation = await backend.call(ctx, "POST", "/conversations", json=link)
        conversation_id = segment(conversation["id"], "conversationId")
        data = await backend.call(
            ctx,
            "POST",
            f"/conversations/{conversation_id}/turns",
            params={"stream": "false"},
            json={"text": question},
        )
        if data.get("error"):
            failure = data["error"]
            raise BackendError(
                502,
                failure.get("code") or "AGENT_ERROR",
                failure.get("message") or "Agent riêng không trả lời được.",
            )
        return shapes.fit(shapes.answer(conversation_id, data["turn"]))

    @mcp.tool(
        name="send_answer_to_channel",
        annotations=WRITES,
        description="Gửi một câu trả lời của agent riêng vào kênh, dưới dạng thẻ trích dẫn ghi rõ là lời của agent "
        "riêng của bạn. Câu trả lời cũng được lưu vào Highlight riêng như khi gửi từ website.",
    )
    async def send_answer_to_channel(
        ctx: Context,
        conversationId: Annotated[
            str, Field(description="id hội thoại, lấy từ ask_personal_agent")
        ],
        turnId: Annotated[
            str, Field(description="id câu trả lời, lấy từ ask_personal_agent")
        ],
        workspaceId: Annotated[str, Field(description="id workspace nhận thẻ")],
        channel: Annotated[str, Field(description="id hoặc tên kênh, ví dụ chung")],
        comment: Annotated[
            str | None,
            Field(description="lời của bạn đi kèm thẻ, không bắt đầu bằng /"),
        ] = None,
    ) -> str:
        words = _message_text(comment)
        path = _channel_path(workspaceId, channel)
        conversation_id = segment(conversationId, "conversationId")
        conversation = await backend.call(
            ctx, "GET", f"/conversations/{conversation_id}"
        )
        turn = _find_turn(conversation, turnId)
        highlight = await backend.call(
            ctx,
            "POST",
            "/private-highlights",
            json={
                "conversationId": conversation_id,
                "turnId": turn["id"],
                "text": turn["text"],
            },
        )
        data = await backend.call(
            ctx, "POST", path, json={"text": words, "quoteIds": [highlight["id"]]}
        )
        return shapes.fit(shapes.posted(data))
