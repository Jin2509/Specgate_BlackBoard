# Runs the Lab 2 unit cases of ReadChannel by calling the tool function against an in-memory backend.
import json
from collections.abc import Awaitable, Callable
from types import SimpleNamespace

import httpx
import pytest

from app.specgate import tools
from app.specgate.client import BackendError, backend

MESSAGE_COUNT = 205
OWNER_TOKEN = "sgt_owner"
OUTSIDER_TOKEN = "sgt_outsider"

ReadChannel = Callable[..., Awaitable[str]]


class ToolRecorder:
    """Stands in for the MCP server and keeps the functions that register() declares."""

    def __init__(self) -> None:
        self.functions: dict[str, Callable] = {}

    def tool(self, name: str, **_: object) -> Callable[[Callable], Callable]:
        def record(function: Callable) -> Callable:
            self.functions[name] = function
            return function

        return record


def refuse(status: int, code: str, message: str) -> httpx.Response:
    return httpx.Response(status, json={"error": {"code": code, "message": message}})


def answer_as_backend(request: httpx.Request) -> httpx.Response:
    """Answer GET .../channels/{channel}/messages the way the backend does for a channel of 205 messages."""
    token = request.headers["Authorization"].removeprefix("Bearer ")
    if token == OUTSIDER_TOKEN:
        return refuse(403, "NOT_MEMBER", "Bạn chưa là thành viên của workspace này.")
    if token != OWNER_TOKEN:
        return refuse(401, "UNAUTHENTICATED", "Token không hợp lệ hoặc đã bị thu hồi.")
    if "/channels/chung/" not in request.url.path:
        return refuse(404, "NOT_FOUND", "Không tìm thấy kênh.")
    query = {name: int(number) for name, number in request.url.params.items()}
    limit = query["limit"]
    numbers = range(1, MESSAGE_COUNT + 1)
    if "after" in query:
        page = [number for number in numbers if number > query["after"]][:limit]
    else:
        page = [number for number in numbers if number < query.get("before", MESSAGE_COUNT + 1)][-limit:]
    rows = [{"seq": number, "senderName": "Lan", "senderKind": "human", "text": f"Tin {number}"} for number in page]
    return httpx.Response(200, json={"channel": {"name": "chung"}, "messages": rows})


@pytest.fixture
async def read_channel(monkeypatch: pytest.MonkeyPatch):
    recorder = ToolRecorder()
    tools.register(recorder)
    transport = httpx.MockTransport(answer_as_backend)
    async with httpx.AsyncClient(transport=transport, base_url="http://backend") as client:
        monkeypatch.setattr(backend, "_client", client)
        yield recorder.functions["read_channel"]


async def read(read_channel: ReadChannel, *, token: str = OWNER_TOKEN, channel: str = "chung", **options: int) -> str:
    context = SimpleNamespace(headers={"authorization": f"Bearer {token}"})
    return await read_channel(context, "w_1", channel, **options)


def list_texts(page: str) -> list[str]:
    return [message["text"] for message in json.loads(page)["messages"]]


class TestReadChannel:
    async def test_utcid01_reads_newest_50_messages_with_sender(self, read_channel):
        page = await read(read_channel)

        assert list_texts(page) == [f"Tin {number}" for number in range(156, 206)]
        assert {message["sender"] for message in json.loads(page)["messages"]} == {"Lan"}

    async def test_utcid02_reads_forward_from_position(self, read_channel):
        page = await read(read_channel, after=200, limit=3)

        assert list_texts(page) == ["Tin 201", "Tin 202", "Tin 203"]

    async def test_utcid03_reads_backward_from_position(self, read_channel):
        page = await read(read_channel, before=196, limit=2)

        assert list_texts(page) == ["Tin 194", "Tin 195"]

    async def test_utcid04_refuses_both_positions(self, read_channel):
        with pytest.raises(BackendError) as caught:
            await read(read_channel, after=1, before=9)

        assert str(caught.value) == "INVALID_ARGUMENT: Chỉ truyền một trong after hoặc before mỗi lần đọc."

    @pytest.mark.parametrize("limit", [pytest.param(200, id="utcid05-200"), pytest.param(201, id="utcid06-201")])
    async def test_page_stops_at_200_messages_and_20000_characters(self, read_channel, limit):
        page = await read(read_channel, limit=limit)

        assert '"Tin 6"' in page and '"Tin 5"' not in page
        assert "[đã cắt: " in page

    @pytest.mark.parametrize(("options", "message"), [
        pytest.param({"token": OUTSIDER_TOKEN}, "NOT_MEMBER: Bạn chưa là thành viên của workspace này.",
                     id="utcid07-outsider"),
        pytest.param({"token": "sgt_khong-ton-tai"}, "UNAUTHENTICATED: Token không hợp lệ hoặc đã bị thu hồi.",
                     id="utcid08-unknown-token"),
        pytest.param({"channel": "khong-co"}, "NOT_FOUND: Không tìm thấy kênh.", id="utcid09-unknown-channel"),
    ])
    async def test_refusal_of_backend_reaches_caller(self, read_channel, options, message):
        with pytest.raises(BackendError) as caught:
            await read(read_channel, **options)

        assert str(caught.value) == message
