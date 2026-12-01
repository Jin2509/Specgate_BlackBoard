# Exposes the three workspace documents as MCP resources, for harnesses that attach them to a question.
from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.server.mcpserver.exceptions import ResourceError

from app.specgate import shapes
from app.specgate.client import BackendError, backend


def _readable(err: BackendError) -> ResourceError:
    """A resource read fails as a readable resource error, not as a crash naming only the URI."""
    return ResourceError(str(err))


def register(mcp: MCPServer) -> None:
    """Attach one resource per workspace document. Each read carries the caller's own token."""

    @mcp.resource(
        "specgate://workspace/{workspaceId}/brief",
        name="workspace_brief",
        title="Bản tổng hợp đầy đủ của workspace",
        description="Bản tổng hợp mới nhất, Markdown, không cắt ngắn. Harness nào gắn tài liệu vào câu hỏi thì "
        "dùng đường này thay cho get_brief vốn bị cắt ở trần ký tự.",
        mime_type="text/markdown",
    )
    async def workspace_brief(workspaceId: str, ctx: Context) -> str:
        try:
            data = await backend.call(ctx, "GET", f"/workspaces/{workspaceId}/brief")
        except BackendError as err:
            raise _readable(err) from err
        return data.get("markdown") or ""

    @mcp.resource(
        "specgate://workspace/{workspaceId}/board",
        name="workspace_board",
        title="Bảng ý tưởng của workspace",
        description="Cả bốn cột của bảng ý tưởng, mỗi thẻ kèm người đưa lên và lý do chốt hay loại.",
        mime_type="application/json",
    )
    async def workspace_board(workspaceId: str, ctx: Context) -> str:
        try:
            data = await backend.call(ctx, "GET", f"/workspaces/{workspaceId}/board")
        except BackendError as err:
            raise _readable(err) from err
        return shapes.fit(shapes.board(data))

    @mcp.resource(
        "specgate://workspace/{workspaceId}/tasks",
        name="workspace_tasks",
        title="Bảng phân công của workspace",
        description="Mọi việc trên bảng phân công, kèm người phụ trách, hạn chót và việc nào đã quá hạn.",
        mime_type="application/json",
    )
    async def workspace_tasks(workspaceId: str, ctx: Context) -> str:
        try:
            data = await backend.call(ctx, "GET", f"/workspaces/{workspaceId}/tasks")
        except BackendError as err:
            raise _readable(err) from err
        return shapes.fit(shapes.tasks(data))
