# Builds the Streamable HTTP app: the MCP endpoint, a liveness route, and the host allowlist.
from contextlib import asynccontextmanager

from mcp.server import MCPServer
from mcp.server.transport_security import TransportSecuritySettings

from app.config import settings
from app.specgate import tools
from app.specgate.client import backend


@asynccontextmanager
async def lifespan(_: MCPServer):
    """Open one HTTP client for the process and close it on shutdown."""
    await backend.start()
    try:
        yield {}
    finally:
        await backend.stop()


mcp = MCPServer(
    name="specgate",
    title="SpecGate Workspace",
    version="0.1.0",
    instructions=(
        "Đọc dữ liệu nhóm trong SpecGate bằng token của chính người hỏi. "
        "Gọi whoami trước khi nói về người dùng, list_workspaces trước khi đọc bảng của một workspace. "
        "Mọi đoạn trích đều kèm người nói; hãy giữ nguyên nhãn đó khi trả lời. "
        "Không có công cụ nào đặt hay xóa API key, chốt ý, hay duyệt thành viên."
    ),
    lifespan=lifespan,
)

tools.register(mcp)


@mcp.custom_route("/health", methods=["GET"])
async def health(_request):
    """Liveness only: no token, no data, so compose and a load balancer can probe it."""
    from starlette.responses import JSONResponse

    return JSONResponse({"status": "ok"})


def build_app():
    """The ASGI app. The host allowlist is the one setting that turns every request into a 421 when wrong."""
    return mcp.streamable_http_app(
        streamable_http_path="/mcp",
        transport_security=TransportSecuritySettings(
            enable_dns_rebinding_protection=True,
            allowed_hosts=settings.hosts,
            allowed_origins=settings.origins,
        ),
    )


app = build_app()
