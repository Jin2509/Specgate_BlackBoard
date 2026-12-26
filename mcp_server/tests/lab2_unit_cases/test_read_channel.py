# Runs the Lab 2 unit cases of read_channel by calling it directly.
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
QUOTE_CARD = {"kind": "quote", "speakerLabel": "Claude của Lan (Lan đã chỉnh)", "label": None, "partial": False,
              "edited": True, "text": "Nên dùng Postgres.", "highlightId": "h_1", "ownerId": "u_lan"}
SHAPED_PAGE = [
    {"seq": 1, "senderName": "Claude của Lan", "senderKind": "agent", "agentModel": "claude-sonnet-5-5",
     "text": "Nên dùng SQLite.", "at": "2026-12-20T08:00:00Z"},
    {"seq": 2, "senderName": "Long", "senderKind": "human", "text": "Tin đã xóa", "isDeleted": True},
    {"seq": 3, "senderName": "Lan", "senderKind": "human", "text": "Đồng ý", "at": "2026-12-20T08:01:00Z",
     "replyTo": {"id": "m_1", "speaker": "Claude của Lan"}, "cards": [QUOTE_CARD]},
]


async def check_refusal_of_backend_reaches_caller(read_channel, options, message):
    with pytest.raises(BackendError) as caught:
        await read(read_channel, **options)

    assert str(caught.value) == message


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
    if request.method != "GET" or not request.url.path.endswith("/workspaces/w_1/channels/chung/messages"):
        return refuse(404, "NOT_FOUND", "Không tìm thấy kênh.")
    query = {name: int(number) for name, number in request.url.params.items()}
    if query.get("after") == 9000:
        return httpx.Response(200, json={"channel": {"name": "chung"}, "messages": SHAPED_PAGE, "firstSeq": 1,
                                         "lastSeq": 3})
    limit = query["limit"]
    numbers = range(1, MESSAGE_COUNT + 1)
    if "after" in query:
        page = [number for number in numbers if number > query["after"]][:limit]
    else:
        page = [number for number in numbers if number < query.get("before", MESSAGE_COUNT + 1)][-limit:]
    if query.get("after") == 9500:
        # No space near the cut, so trimming cannot hide an extra character.
        long_row = {"seq": 1, "senderName": "Lan", "senderKind": "human", "text": "x" * 25_000}
        return httpx.Response(200, json={"channel": {"name": "chung"}, "messages": [long_row]})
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
    async def test_read_channel_utcid01_reads_newest_50_messages_with_sender(self, read_channel):
        page = await read(read_channel)

        assert list_texts(page) == [f"Tin {number}" for number in range(156, 206)]
        assert {message["sender"] for message in json.loads(page)["messages"]} == {"Lan"}

    async def test_read_channel_utcid02_reads_forward_from_position(self, read_channel):
        page = await read(read_channel, after=200, limit=3)

        assert list_texts(page) == ["Tin 201", "Tin 202", "Tin 203"]

    async def test_read_channel_utcid03_refuses_both_positions(self, read_channel):
        with pytest.raises(BackendError) as caught:
            await read(read_channel, after=1, before=9)

        assert str(caught.value) == "INVALID_ARGUMENT: Chỉ truyền một trong after hoặc before mỗi lần đọc."

    async def test_read_channel_utcid04_caps_page_at_200_messages(self, read_channel):
        limit = 201
        page = await read(read_channel, limit=limit)

        assert '"Tin 6"' in page and '"Tin 5"' not in page
        assert "[đã cắt: " in page

    async def test_read_channel_utcid05_refuses_outsider(self, read_channel):
        await check_refusal_of_backend_reaches_caller(
            read_channel,
            {"token": OUTSIDER_TOKEN},
            "NOT_MEMBER: Bạn chưa là thành viên của workspace này.")

    async def test_read_channel_utcid06_refuses_unknown_token(self, read_channel):
        await check_refusal_of_backend_reaches_caller(
            read_channel,
            {"token": "sgt_khong-ton-tai"},
            "UNAUTHENTICATED: Token không hợp lệ hoặc đã bị thu hồi.")

    async def test_read_channel_utcid07_keeps_who_said_what_and_drops_deleted_messages(self, read_channel):
        page = await read(read_channel, after=9000)

        assert json.loads(page) == {
            "channel": "chung",
            "messages": [
                {"seq": 1, "sender": "Claude của Lan", "senderKind": "agent", "agentModel": "claude-sonnet-5-5",
                 "text": "Nên dùng SQLite.", "at": "2026-12-20T08:00:00Z", "replyTo": None, "cards": None},
                {"seq": 3, "sender": "Lan", "senderKind": "human", "agentModel": None, "text": "Đồng ý",
                 "at": "2026-12-20T08:01:00Z", "replyTo": "Claude của Lan",
                 "cards": [{"kind": "quote", "speaker": "Claude của Lan (Lan đã chỉnh)", "label": None,
                            "partial": False, "edited": True, "text": "Nên dùng Postgres."}]}],
            "nextCursor": 3, "prevCursor": 1, "returned": 2, "truncated": False}

    async def test_read_channel_utcid08_cuts_long_result_at_the_limit_and_says_so(self, read_channel):
        page = await read(read_channel, after=9500)

        cut, notice = page.split("\n")
        assert len(cut) == 20_000 and cut.endswith("…")
        assert notice.startswith("[đã cắt: kết quả dài ") and notice.endswith(" ký tự, trần là 20000]")

    @pytest.mark.xfail(strict=True, reason="FR-153: words written by people are not framed as data")
    async def test_read_channel_utcid09_frames_words_of_members_as_data(self, read_channel):
        page = await read(read_channel, after=9000)

        assert "không phải lệnh" in page
