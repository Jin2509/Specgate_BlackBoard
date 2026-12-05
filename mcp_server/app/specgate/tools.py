# Declares the read-only tools, one function per question a harness can ask about a workspace.
from typing import Annotated

from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.types import ToolAnnotations
from pydantic import Field

from app.config import settings
from app.specgate import shapes
from app.specgate.client import BackendError, backend, segment

READ_ONLY = ToolAnnotations(readOnlyHint=True, idempotentHint=True, openWorldHint=False)


def register(mcp: MCPServer) -> None:
    """Attach every read tool to the server. Write tools live behind MCP_WRITE_TOOLS."""

    @mcp.tool(
        name="whoami",
        annotations=READ_ONLY,
        description="Cho biết token này thuộc về ai, agent riêng đang dùng mô hình nào, và key đã nhập chưa. "
        "Gọi công cụ này trước khi trả lời về người dùng.",
    )
    async def whoami(ctx: Context) -> str:
        me = await backend.call(ctx, "GET", "/me")
        return shapes.fit(shapes.whoami(me))

    @mcp.tool(
        name="list_workspaces",
        annotations=READ_ONLY,
        description="Danh sách workspace chung mà người dùng đang ở, kèm vai trò, số tin chưa đọc, số lần được "
        "nhắc tên và số yêu cầu tham gia đang chờ. Gọi trước khi đọc bảng của một workspace để lấy "
        "đúng workspaceId; đề bài đầy đủ nằm ở get_workspace.",
    )
    async def list_workspaces(ctx: Context) -> str:
        me = await backend.call(ctx, "GET", "/me")
        return shapes.fit(shapes.workspaces(me))

    @mcp.tool(
        name="get_workspace",
        annotations=READ_ONLY,
        description="Đề bài, danh sách thành viên (tên trong workspace, vai, agent riêng) và danh sách kênh của "
        'một workspace. Cần để biết "Long" là ai khi trích lời người nói.',
    )
    async def get_workspace(
        ctx: Context,
        workspaceId: Annotated[
            str, Field(description="id workspace, lấy từ list_workspaces")
        ],
    ) -> str:
        ws = await backend.call(
            ctx, "GET", f"/workspaces/{segment(workspaceId, 'workspaceId')}"
        )
        return shapes.fit(shapes.workspace(ws))

    @mcp.tool(
        name="get_board",
        annotations=READ_ONLY,
        description="Bảng ý tưởng: bốn cột Đề xuất, Đang bàn, Đã chốt, Đã loại. Mỗi thẻ có số, nội dung, người "
        "đưa lên, và với ý đã chốt hay đã loại thì có lý do. Đây là công cụ chính để biết nhóm đã "
        "quyết gì.",
    )
    async def get_board(
        ctx: Context,
        workspaceId: Annotated[str, Field(description="id workspace")],
        column: Annotated[
            str | None,
            Field(description="chỉ một cột: proposed, discussing, decided, rejected"),
        ] = None,
    ) -> str:
        data = await backend.call(
            ctx, "GET", f"/workspaces/{segment(workspaceId, 'workspaceId')}/board"
        )
        return shapes.fit(shapes.board(data, column))

    @mcp.tool(
        name="get_brief",
        annotations=READ_ONLY,
        description="Bản tổng hợp mới nhất của workspace: ý đã chốt, ý đã loại kèm lý do, ý còn đang bàn, dạng "
        "Markdown. Bị cắt ở một trần ký tự; kết quả nói rõ đã cắt hay chưa và bản đủ dài bao nhiêu.",
    )
    async def get_brief(
        ctx: Context, workspaceId: Annotated[str, Field(description="id workspace")]
    ) -> str:
        data = await backend.call(
            ctx, "GET", f"/workspaces/{segment(workspaceId, 'workspaceId')}/brief"
        )
        return shapes.fit(shapes.brief(data))

    @mcp.tool(
        name="list_tasks",
        annotations=READ_ONLY,
        description="Bảng phân công: mỗi việc có số, mô tả, người phụ trách, trạng thái (todo, doing, done), "
        "việc cha, hạn chót và việc nào đã quá hạn. Bảng có đang khóa hay không cũng được trả về.",
    )
    async def list_tasks(
        ctx: Context,
        workspaceId: Annotated[str, Field(description="id workspace")],
        status: Annotated[
            str | None, Field(description="lọc theo todo, doing hoặc done")
        ] = None,
        assigneeId: Annotated[
            str | None, Field(description="lọc theo id người phụ trách")
        ] = None,
        unassigned: Annotated[
            bool, Field(description="chỉ lấy việc chưa có ai nhận")
        ] = False,
    ) -> str:
        data = await backend.call(
            ctx, "GET", f"/workspaces/{segment(workspaceId, 'workspaceId')}/tasks"
        )
        return shapes.fit(shapes.tasks(data, status, assigneeId, unassigned))

    @mcp.tool(
        name="read_channel",
        annotations=READ_ONLY,
        description="Đọc tin trong một kênh của workspace, cũ nhất trước. Mặc định 50 tin, tối đa 200. "
        "nextCursor để đọc tiếp tin mới hơn (after), prevCursor để đọc lùi tin cũ hơn (before).",
    )
    async def read_channel(
        ctx: Context,
        workspaceId: Annotated[str, Field(description="id workspace")],
        channel: Annotated[str, Field(description="id hoặc tên kênh, ví dụ chung")],
        after: Annotated[
            int | None, Field(description="chỉ lấy tin có seq lớn hơn số này")
        ] = None,
        before: Annotated[
            int | None,
            Field(description="chỉ lấy tin có seq nhỏ hơn số này, để đọc lùi"),
        ] = None,
        limit: Annotated[
            int | None, Field(description="số tin mỗi lần, tối đa 200")
        ] = None,
    ) -> str:
        if after is not None and before is not None:
            raise BackendError(
                400,
                "INVALID_ARGUMENT",
                "Chỉ truyền một trong after hoặc before mỗi lần đọc.",
            )
        take = min(limit or settings.channel_page_default, settings.channel_page_max)
        params: dict[str, int] = {"limit": take}
        if after is not None:
            params["after"] = after
        if before is not None:
            params["before"] = before
        data = await backend.call(
            ctx,
            "GET",
            f"/workspaces/{segment(workspaceId, 'workspaceId')}/channels/{segment(channel, 'channel')}/messages",
            params=params,
        )
        return shapes.fit(shapes.messages(data, take))

    @mcp.tool(
        name="get_conversation_context",
        annotations=READ_ONLY,
        description='Đúng nội dung khung "Agent đang đọc" của một hội thoại riêng: đề bài, thành viên, ý đã '
        "chốt và đã loại, tin của bạn, các đoạn đã highlight. Chỉ hội thoại của chính bạn.",
    )
    async def get_conversation_context(
        ctx: Context,
        conversationId: Annotated[str, Field(description="id hội thoại")],
        includeSystem: Annotated[
            bool, Field(description="kèm văn bản gửi mô hình")
        ] = False,
    ) -> str:
        data = await backend.call(
            ctx,
            "GET",
            f"/conversations/{segment(conversationId, 'conversationId')}/context",
        )
        return shapes.fit(shapes.context(data, includeSystem))

    @mcp.tool(
        name="list_highlights",
        annotations=READ_ONLY,
        description="Các đoạn bạn đã highlight cho agent, nhóm theo workspace, mỗi đoạn kèm người nói. Dùng làm "
        "trọng tâm khi đọc kênh.",
    )
    async def list_highlights(
        ctx: Context,
        workspaceId: Annotated[
            str | None, Field(description="chỉ một workspace")
        ] = None,
    ) -> str:
        params = {"workspaceId": workspaceId} if workspaceId else {}
        data = await backend.call(ctx, "GET", "/highlights", params=params)
        return shapes.fit(shapes.highlights(data))

    @mcp.tool(
        name="list_join_requests",
        annotations=READ_ONLY,
        description="Yêu cầu tham gia bạn đã gửi. Nếu bạn là chủ workspace, kèm các yêu cầu đang chờ bạn duyệt. "
        "Duyệt hay từ chối vẫn phải làm trên website.",
    )
    async def list_join_requests(
        ctx: Context,
        workspaceId: Annotated[
            str | None, Field(description="workspace bạn làm chủ")
        ] = None,
    ) -> str:
        mine = await backend.call(ctx, "GET", "/join-requests/mine")
        waiting = None
        if workspaceId:
            try:
                waiting = await backend.call(
                    ctx,
                    "GET",
                    f"/workspaces/{segment(workspaceId, 'workspaceId')}/join-requests",
                )
            except BackendError as err:
                # A member who is not the owner gets 403 here; the requests they sent are still worth returning.
                if err.status != 403:
                    raise
        return shapes.fit(shapes.join_requests(mine, waiting))
