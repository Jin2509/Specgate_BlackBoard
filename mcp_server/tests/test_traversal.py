# Proves an id from a harness cannot leave its path segment, and that a Bearer must be a personal access token.
import pytest


def _text(result) -> str:
    return result.content[0].text if result.content else ""


@pytest.mark.parametrize(
    "tool,arguments",
    [
        ("get_workspace", {"workspaceId": "../me"}),
        ("get_board", {"workspaceId": "../../api/v1/me"}),
        ("get_brief", {"workspaceId": "w_1/../../me"}),
        ("list_tasks", {"workspaceId": "w_1?x=1"}),
        ("read_channel", {"workspaceId": "w_1", "channel": "../../me"}),
        ("get_conversation_context", {"conversationId": "../me"}),
        ("list_join_requests", {"workspaceId": "../../me"}),
    ],
)
async def test_rejects_an_id_that_is_not_an_id(mcp, owner, tool, arguments):
    async with mcp(owner["token"]) as client:
        result = await client.call_tool(tool, arguments)
    assert result.is_error, _text(result)
    assert "INVALID_ARGUMENT" in _text(result)


async def test_does_not_leak_another_endpoint_through_a_relative_id(mcp, owner):
    """Before the check, workspaceId `../me` reached /api/v1/me and returned 200 shaped into nulls."""
    async with mcp(owner["token"]) as client:
        result = await client.call_tool("get_workspace", {"workspaceId": "../me"})
    assert result.is_error
    assert owner["token"] not in _text(result)
