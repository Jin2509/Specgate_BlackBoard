# Checks the server advertises exactly the ten documented read tools and nothing else.
# Traceability: TC-UC19-08 (read-only surface while MCP_WRITE_TOOLS is off), TC-UC19-14 step 6.
import pytest

READ_TOOLS = [
    "whoami",
    "list_workspaces",
    "get_workspace",
    "get_board",
    "get_brief",
    "list_tasks",
    "read_channel",
    "get_conversation_context",
    "list_highlights",
    "list_join_requests",
]

WRITE_TOOL_NAMES = {
    "post_channel_message",
    "create_board_item",
    "create_task",
    "set_task_status",
    "ask_personal_agent",
    "send_answer_to_channel",
}


async def test_lists_the_ten_documented_read_tools_in_order(mcp, owner):
    async with mcp(owner["token"]) as client:
        tools = await client.list_tools()
    assert [t.name for t in tools.tools] == READ_TOOLS


async def test_every_tool_is_marked_read_only(mcp, owner):
    async with mcp(owner["token"]) as client:
        tools = await client.list_tools()
    assert all(
        t.annotations is not None and t.annotations.read_only_hint is True
        for t in tools.tools
    )


async def test_hides_every_write_tool_while_the_flag_is_off(mcp, owner):
    async with mcp(owner["token"]) as client:
        names = {t.name for t in (await client.list_tools()).tools}
    assert names.isdisjoint(WRITE_TOOL_NAMES)


async def test_tool_listing_needs_no_token(mcp):
    """Discovery is public; only the calls are authenticated, so a harness can show its tool list before signing in."""
    async with mcp(None) as client:
        tools = await client.list_tools()
    assert len(tools.tools) == 10


@pytest.mark.parametrize("name", READ_TOOLS)
async def test_documents_a_description_for_each_tool(mcp, owner, name):
    async with mcp(owner["token"]) as client:
        tools = {t.name: t for t in (await client.list_tools()).tools}
    assert tools[name].description and len(tools[name].description) > 30
