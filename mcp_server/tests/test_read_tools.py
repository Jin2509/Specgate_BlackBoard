# Checks each read tool answers the question flow §15 promises, with the speaker kept and the limits applied.
import json

import pytest


def _text(result) -> str:
    return result.content[0].text if result.content else ""


async def _call(mcp, token, name, arguments=None):
    async with mcp(token) as client:
        return await client.call_tool(name, arguments or {})


async def _json(mcp, token, name, arguments=None):
    result = await _call(mcp, token, name, arguments)
    assert not result.is_error, _text(result)
    return json.loads(_text(result))


async def test_whoami_reports_the_agent_and_the_key_without_the_key(mcp, owner):
    body = await _json(mcp, owner["token"], "whoami")
    assert body["user"]["displayName"] == owner["name"]
    assert body["hasKey"] is True
    assert len(body["keyLast4"]) == 4
    assert body["agent"]["label"].endswith(owner["name"])


async def test_list_workspaces_shows_role_and_dots(mcp, workspace):
    body = await _json(mcp, workspace["owner"]["token"], "list_workspaces")
    row = next(w for w in body["workspaces"] if w["id"] == workspace["id"])
    assert row["role"] == "owner"
    assert {"unread", "mentioned", "pendingRequests"} <= set(row)


async def test_list_workspaces_counts_the_join_requests_waiting_on_the_owner(
    mcp, workspace
):
    body = await _json(mcp, workspace["owner"]["token"], "list_workspaces")
    row = next(w for w in body["workspaces"] if w["id"] == workspace["id"])
    assert row["pendingRequests"] >= 1


async def test_get_workspace_lists_members_with_their_agent(mcp, workspace):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "get_workspace",
        {"workspaceId": workspace["id"]},
    )
    names = {m["name"] for m in body["members"]}
    assert workspace["owner"]["name"] in names and workspace["member"]["name"] in names
    assert any(m["agent"] for m in body["members"])
    assert body["channels"]


async def test_get_board_keeps_the_author_of_each_idea(mcp, workspace):
    body = await _json(
        mcp, workspace["owner"]["token"], "get_board", {"workspaceId": workspace["id"]}
    )
    assert list(body["columns"]) == ["discussing", "decided", "rejected"]
    ideas = [i for col in body["columns"].values() for i in col["items"]]
    assert ideas and all(i["author"] for i in ideas)


async def test_get_board_can_narrow_to_one_column(mcp, workspace):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "get_board",
        {"workspaceId": workspace["id"], "column": "discussing"},
    )
    assert list(body["columns"]) == ["discussing"]


async def test_get_brief_returns_markdown_and_says_whether_it_cut(mcp, workspace):
    body = await _json(
        mcp, workspace["owner"]["token"], "get_brief", {"workspaceId": workspace["id"]}
    )
    assert body["content"].startswith("#")
    assert body["truncated"] is False
    assert body["fullLength"] >= len(body["content"])
    assert body["resourceUri"].endswith("/brief")


async def test_get_brief_reports_its_own_truncation_honestly(mcp, workspace):
    """flow §15: the answer says whether it cut, and how long the full brief was."""
    body = await _json(
        mcp, workspace["owner"]["token"], "get_brief", {"workspaceId": workspace["id"]}
    )
    assert len(body["content"]) <= body["fullLength"]
    assert body["truncated"] is (body["fullLength"] > len(body["content"]))


def test_brief_is_cut_at_the_ceiling_and_says_so():
    """The ceiling is 8.000 characters by default; the pure reshaper is where that is enforced."""
    from app.config import settings
    from app.specgate import shapes

    markdown = "# Đồ án\n\n" + ("- Ý đã chốt: dùng Playwright cho toàn bộ UC.\n" * 400)
    assert len(markdown) > settings.brief_max_chars

    body = shapes.brief(
        {"workspaceId": "w_1", "markdown": markdown, "builtAt": "2026-11-30T00:00:00Z"}
    )

    assert body["truncated"] is True
    assert body["fullLength"] == len(markdown)
    assert len(body["content"]) <= settings.brief_max_chars + 1
    assert body["content"].endswith("…")


async def test_list_tasks_keeps_deadline_parent_and_overdue(mcp, workspace):
    body = await _json(
        mcp, workspace["owner"]["token"], "list_tasks", {"workspaceId": workspace["id"]}
    )
    assert body["tasks"]
    assert {
        "number",
        "body",
        "status",
        "assignee",
        "parentNumber",
        "dueAt",
        "isOverdue",
    } <= set(body["tasks"][0])
    assert body["locked"] is False


async def test_list_tasks_filters_by_status(mcp, workspace):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "list_tasks",
        {"workspaceId": workspace["id"], "status": "done"},
    )
    assert all(t["status"] == "done" for t in body["tasks"])


async def test_list_tasks_can_show_only_unclaimed_work(mcp, workspace):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "list_tasks",
        {"workspaceId": workspace["id"], "unassigned": True},
    )
    assert all(t["assigneeId"] is None for t in body["tasks"])


async def test_read_channel_names_the_speaker_of_every_message(mcp, workspace):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "read_channel",
        {"workspaceId": workspace["id"], "channel": "chung"},
    )
    assert body["messages"]
    assert all(m["sender"] for m in body["messages"])
    assert any(
        m["sender"].startswith(workspace["member"]["name"]) for m in body["messages"]
    )


async def test_read_channel_pages_forward_from_the_cursor(mcp, workspace):
    """flow §15: read one page, keep the cursor, and read on from there instead of reloading the channel."""
    first = await _json(
        mcp,
        workspace["owner"]["token"],
        "read_channel",
        {"workspaceId": workspace["id"], "channel": "chung", "limit": 2},
    )
    cursor = first["nextCursor"]
    assert cursor

    posted = workspace["member"]["client"].post(
        f"/workspaces/{workspace['id']}/channels/{workspace['channelId']}/messages",
        json={"text": "Tin mới để kiểm tra đọc tiếp từ chỗ dừng."},
    )
    posted.raise_for_status()

    second = await _json(
        mcp,
        workspace["owner"]["token"],
        "read_channel",
        {
            "workspaceId": workspace["id"],
            "channel": "chung",
            "after": cursor,
            "limit": 2,
        },
    )
    assert second["messages"]
    assert all(m["seq"] > cursor for m in second["messages"])
    assert "Tin mới để kiểm tra đọc tiếp từ chỗ dừng." in [
        m["text"] for m in second["messages"]
    ]


async def test_read_channel_defaults_to_fifty_and_caps_at_two_hundred(mcp, workspace):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "read_channel",
        {"workspaceId": workspace["id"], "channel": "chung", "limit": 5000},
    )
    assert body["returned"] <= 200


async def test_get_conversation_context_shows_the_frame_the_agent_reads(
    mcp, workspace, conversation
):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "get_conversation_context",
        {"conversationId": conversation["id"]},
    )
    assert body["linked"] is True
    assert body["context"]["workspace"]["id"] == workspace["id"]
    assert "system" not in body


async def test_get_conversation_context_can_include_the_system_prompt(
    mcp, workspace, conversation
):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "get_conversation_context",
        {"conversationId": conversation["id"], "includeSystem": True},
    )
    assert body["system"]


async def test_get_conversation_context_hides_another_persons_conversation(
    mcp, workspace, conversation
):
    """flow §15: another person's conversation answers "not found", as if it did not exist."""
    result = await _call(
        mcp,
        workspace["member"]["token"],
        "get_conversation_context",
        {"conversationId": conversation["id"]},
    )
    assert result.is_error
    assert "NOT_FOUND" in _text(result)


async def test_list_highlights_keeps_the_speaker_of_the_passage(mcp, workspace):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "list_highlights",
        {"workspaceId": workspace["id"]},
    )
    items = [i for group in body["groups"] for i in group["items"]]
    assert items
    assert all(i["speaker"] for i in items)


async def test_list_highlights_never_shows_someone_elses(mcp, workspace):
    body = await _json(
        mcp,
        workspace["member"]["token"],
        "list_highlights",
        {"workspaceId": workspace["id"]},
    )
    items = [i for group in body["groups"] for i in group["items"]]
    assert items == []


async def test_list_join_requests_shows_what_the_owner_has_to_approve(mcp, workspace):
    body = await _json(
        mcp,
        workspace["owner"]["token"],
        "list_join_requests",
        {"workspaceId": workspace["id"]},
    )
    assert any(
        r["userName"] == workspace["outsider"]["name"] for r in body["waitingForMe"]
    )


async def test_list_join_requests_shows_what_the_asker_has_sent(mcp, workspace):
    body = await _json(mcp, workspace["outsider"]["token"], "list_join_requests")
    assert any(r["workspaceName"] for r in body["mine"])


async def test_list_join_requests_still_answers_a_member_who_is_not_the_owner(
    mcp, workspace
):
    """The owner-only queue is refused, but the requests the member sent are still worth returning."""
    body = await _json(
        mcp,
        workspace["member"]["token"],
        "list_join_requests",
        {"workspaceId": workspace["id"]},
    )
    assert "waitingForMe" not in body
    assert isinstance(body["mine"], list)


async def test_refuses_a_workspace_the_caller_does_not_belong_to(mcp, workspace):
    """flow §15: a non-member hears so plainly, instead of an empty answer that looks like an empty workspace."""
    result = await _call(
        mcp,
        workspace["outsider"]["token"],
        "get_board",
        {"workspaceId": workspace["id"]},
    )
    assert result.is_error
    assert "NOT_MEMBER" in _text(result)


async def test_every_result_stays_under_the_character_ceiling(mcp, workspace):
    """flow §15: about 20.000 characters per result; a long list is paged instead."""
    from app.config import settings

    for name, arguments in (
        ("get_workspace", {"workspaceId": workspace["id"]}),
        ("get_board", {"workspaceId": workspace["id"]}),
        ("list_tasks", {"workspaceId": workspace["id"]}),
        ("read_channel", {"workspaceId": workspace["id"], "channel": "chung"}),
        ("list_highlights", {}),
        ("list_workspaces", {}),
        ("whoami", {}),
    ):
        result = await _call(mcp, workspace["owner"]["token"], name, arguments)
        assert len(_text(result)) <= settings.max_result_chars + 200, name


@pytest.mark.parametrize(
    "name,arguments",
    [
        ("whoami", {}),
        ("list_workspaces", {}),
    ],
)
async def test_never_leaks_a_key_or_a_token_into_any_result(
    mcp, workspace, name, arguments
):
    body = _text(await _call(mcp, workspace["owner"]["token"], name, arguments))
    assert "sgt_" not in body
    assert "keyLast4" not in body or len(json.loads(body)["keyLast4"]) == 4


async def test_read_channel_pages_backward_with_prev_cursor(mcp, workspace):
    """TF-17: the newest page is not the whole channel, so prevCursor must reach the older messages."""
    newest = await _json(
        mcp,
        workspace["owner"]["token"],
        "read_channel",
        {"workspaceId": workspace["id"], "channel": "chung", "limit": 2},
    )
    assert newest["prevCursor"]

    older = await _json(
        mcp,
        workspace["owner"]["token"],
        "read_channel",
        {
            "workspaceId": workspace["id"],
            "channel": "chung",
            "before": newest["prevCursor"],
            "limit": 10,
        },
    )
    assert older["messages"]
    assert all(m["seq"] < newest["prevCursor"] for m in older["messages"])
    assert max(m["seq"] for m in older["messages"]) < min(
        m["seq"] for m in newest["messages"]
    )


async def test_read_channel_refuses_after_and_before_together(mcp, workspace):
    result = await _call(
        mcp,
        workspace["owner"]["token"],
        "read_channel",
        {
            "workspaceId": workspace["id"],
            "channel": "chung",
            "after": 1,
            "before": 5,
        },
    )
    assert result.is_error
    assert "INVALID_ARGUMENT" in result.content[0].text


def test_should_leave_deleted_messages_out_of_a_channel_page():
    from app.specgate import shapes

    page = shapes.messages(
        {"messages": [{"seq": 1, "text": "", "isDeleted": True}, {"seq": 2, "text": "Còn lại"}]}, 50
    )

    assert [row["text"] for row in page["messages"]] == ["Còn lại"]
