# Checks the optional write tools: each one acts under the caller's name and keeps the website's permissions.
# Traceability: TC-UC19-14 (no slash command through MCP), flow §15 "Agent trong harness làm được gì khi bật quyền ghi".
import json
import uuid

from test_tool_surface import READ_TOOLS, WRITE_TOOL_NAMES

WRITE_TOOLS = [
    "post_channel_message",
    "create_board_item",
    "create_task",
    "set_task_status",
    "ask_personal_agent",
    "send_answer_to_channel",
]


def _text(result) -> str:
    return result.content[0].text if result.content else ""


async def _call(connect, token, name, arguments=None):
    async with connect(token) as client:
        return await client.call_tool(name, arguments or {})


async def _json(connect, token, name, arguments=None):
    result = await _call(connect, token, name, arguments)
    assert not result.is_error, _text(result)
    return json.loads(_text(result))


def _messages(workspace) -> list[dict]:
    api = workspace["owner"]["client"]
    path = f"/workspaces/{workspace['id']}/channels/{workspace['channelId']}/messages"
    return api.get(path, params={"limit": 200}).json()["messages"]


async def test_should_list_the_six_write_tools_after_the_read_tools(write_mcp, owner):
    async with write_mcp(owner["token"]) as client:
        tools = (await client.list_tools()).tools
    assert [t.name for t in tools] == READ_TOOLS + WRITE_TOOLS
    assert set(WRITE_TOOLS) == WRITE_TOOL_NAMES
    writers = [t for t in tools if t.name in WRITE_TOOL_NAMES]
    assert all(t.annotations and t.annotations.read_only_hint is False for t in writers)


async def test_should_post_a_message_under_the_callers_name(
    write_mcp, workspace, write_tokens
):
    text = f"Gửi qua MCP {uuid.uuid4().hex[:6]}"
    body = await _json(
        write_mcp,
        write_tokens["member"],
        "post_channel_message",
        {
            "workspaceId": workspace["id"],
            "channel": workspace["channelId"],
            "text": text,
        },
    )
    sent = body["messages"][0]
    assert sent["text"] == text
    assert sent["sender"].startswith(workspace["member"]["name"])
    assert sent["senderKind"] == "human"


async def test_should_refuse_a_slash_command_and_leave_the_channel_and_board_unchanged(
    write_mcp, workspace, write_tokens
):
    api = workspace["owner"]["client"]
    board_before = api.get(f"/workspaces/{workspace['id']}/board").json()
    count_before = len(_messages(workspace))
    result = await _call(
        write_mcp,
        write_tokens["owner"],
        "post_channel_message",
        {
            "workspaceId": workspace["id"],
            "channel": workspace["channelId"],
            "text": "  /decide #1 chốt vì đủ",
        },
    )
    assert result.is_error
    assert "COMMAND_NOT_ALLOWED" in _text(result)
    assert len(_messages(workspace)) == count_before
    assert api.get(f"/workspaces/{workspace['id']}/board").json() == board_before


async def test_should_refuse_a_write_from_a_read_only_token(write_mcp, workspace):
    result = await _call(
        write_mcp,
        workspace["member"]["token"],
        "post_channel_message",
        {
            "workspaceId": workspace["id"],
            "channel": workspace["channelId"],
            "text": "Không được gửi",
        },
    )
    assert result.is_error
    assert "TOKEN_SCOPE" in _text(result)


async def test_should_add_an_idea_to_the_discussing_column_as_the_caller(
    write_mcp, workspace, write_tokens
):
    idea = f"Ý thêm qua MCP {uuid.uuid4().hex[:6]}"
    card = await _json(
        write_mcp,
        write_tokens["member"],
        "create_board_item",
        {"workspaceId": workspace["id"], "body": idea},
    )
    assert card["kind"] == "idea"
    assert card["body"] == idea
    assert card["status"] == "discussing"
    assert card["author"].startswith(workspace["member"]["name"])


async def test_should_refuse_a_task_from_a_member_and_accept_one_from_the_owner(
    write_mcp, workspace, write_tokens
):
    arguments = {
        "workspaceId": workspace["id"],
        "body": f"Việc qua MCP {uuid.uuid4().hex[:6]}",
    }
    refused = await _call(write_mcp, write_tokens["member"], "create_task", arguments)
    assert refused.is_error

    created = await _json(write_mcp, write_tokens["owner"], "create_task", arguments)
    assert created["tasks"][0]["body"] == arguments["body"]
    assert created["tasks"][0]["status"] == "todo"


async def test_should_let_the_assignee_move_their_own_task(
    write_mcp, workspace, write_tokens
):
    created = await _json(
        write_mcp,
        write_tokens["owner"],
        "create_task",
        {
            "workspaceId": workspace["id"],
            "body": f"Việc của thành viên {uuid.uuid4().hex[:6]}",
            "assigneeId": workspace["member"]["id"],
        },
    )
    number = created["tasks"][0]["number"]
    moved = await _json(
        write_mcp,
        write_tokens["member"],
        "set_task_status",
        {"workspaceId": workspace["id"], "number": number, "status": "doing"},
    )
    assert moved["tasks"][0]["status"] == "doing"


async def test_should_send_the_agents_answer_as_a_card_with_the_agent_as_speaker(
    write_mcp, workspace, write_tokens
):
    answer = await _json(
        write_mcp,
        write_tokens["owner"],
        "ask_personal_agent",
        {
            "question": "Tóm tắt ý chính của nhóm trong một câu.",
            "workspaceId": workspace["id"],
        },
    )
    assert answer["text"]
    assert answer["speaker"]

    body = await _json(
        write_mcp,
        write_tokens["owner"],
        "send_answer_to_channel",
        {
            "conversationId": answer["conversationId"],
            "turnId": answer["turnId"],
            "workspaceId": workspace["id"],
            "channel": workspace["channelId"],
            "comment": "Agent của mình trả lời thế này",
        },
    )
    sent = body["messages"][0]
    assert sent["sender"].startswith(workspace["owner"]["name"])
    assert sent["cards"][0]["speaker"] == answer["speaker"]
    assert sent["cards"][0]["text"] == answer["text"]


async def test_should_refuse_a_slash_command_as_the_comment_on_an_answer(
    write_mcp, workspace, write_tokens
):
    result = await _call(
        write_mcp,
        write_tokens["owner"],
        "send_answer_to_channel",
        {
            "conversationId": "c_missing",
            "turnId": "t_missing",
            "workspaceId": workspace["id"],
            "channel": workspace["channelId"],
            "comment": "/brief",
        },
    )
    assert result.is_error
    assert "COMMAND_NOT_ALLOWED" in _text(result)
