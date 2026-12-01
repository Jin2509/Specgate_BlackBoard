# Checks the three workspace resources and the three sample prompts flow §15 promises.
import json

import pytest

BRIEF = "specgate://workspace/{workspaceId}/brief"
BOARD = "specgate://workspace/{workspaceId}/board"
TASKS = "specgate://workspace/{workspaceId}/tasks"


async def test_advertises_the_three_workspace_documents(mcp, owner):
    async with mcp(owner["token"]) as client:
        templates = {
            t.uri_template
            for t in (await client.list_resource_templates()).resource_templates
        }
    assert templates == {BRIEF, BOARD, TASKS}


async def test_advertises_the_three_sample_prompts(mcp, owner):
    async with mcp(owner["token"]) as client:
        names = {p.name for p in (await client.list_prompts()).prompts}
    assert names == {"review_my_tasks", "summarize_channel", "draft_board_idea"}


async def test_brief_resource_returns_the_uncut_markdown(mcp, workspace):
    """flow §15: the resource is the full document; the tool is the cut one."""
    async with mcp(workspace["owner"]["token"]) as client:
        read = await client.read_resource(BRIEF.format(workspaceId=workspace["id"]))
    text = read.contents[0].text
    assert text.startswith("#")
    assert not text.endswith("…")


async def test_board_resource_keeps_the_author_of_each_idea(mcp, workspace):
    async with mcp(workspace["owner"]["token"]) as client:
        read = await client.read_resource(BOARD.format(workspaceId=workspace["id"]))
    body = json.loads(read.contents[0].text)
    ideas = [i for col in body["columns"].values() for i in col["items"]]
    assert ideas and all(i["author"] for i in ideas)


async def test_tasks_resource_lists_deadlines(mcp, workspace):
    async with mcp(workspace["owner"]["token"]) as client:
        read = await client.read_resource(TASKS.format(workspaceId=workspace["id"]))
    body = json.loads(read.contents[0].text)
    assert body["tasks"]
    assert {"dueAt", "isOverdue", "assignee"} <= set(body["tasks"][0])


async def test_a_resource_read_carries_the_callers_token(mcp, workspace):
    """A non-member must not read the board through a resource any more than through a tool."""
    async with mcp(workspace["outsider"]["token"]) as client:
        with pytest.raises(Exception) as failure:
            await client.read_resource(BOARD.format(workspaceId=workspace["id"]))
    assert "NOT_MEMBER" in str(failure.value)


async def test_a_resource_read_without_a_token_is_refused(mcp, workspace):
    async with mcp(None) as client:
        with pytest.raises(Exception) as failure:
            await client.read_resource(BOARD.format(workspaceId=workspace["id"]))
    assert "UNAUTHENTICATED" in str(failure.value)


async def test_review_my_tasks_asks_for_deadlines_and_overdue_work(mcp, owner):
    async with mcp(owner["token"]) as client:
        prompt = await client.get_prompt("review_my_tasks", {"workspaceId": "w_1"})
    text = prompt.messages[0].content.text
    assert "quá hạn" in text and "sắp tới hạn" in text


async def test_summarize_channel_names_the_channel_and_keeps_speakers(mcp, owner):
    async with mcp(owner["token"]) as client:
        prompt = await client.get_prompt(
            "summarize_channel", {"workspaceId": "w_1", "channel": "chung"}
        )
    text = prompt.messages[0].content.text
    assert "#chung" in text and "highlight" in text


async def test_draft_board_idea_asks_for_three_open_questions(mcp, owner):
    async with mcp(owner["token"]) as client:
        prompt = await client.get_prompt(
            "draft_board_idea", {"workspaceId": "w_1", "topic": "chọn công cụ test"}
        )
    text = prompt.messages[0].content.text
    assert "chọn công cụ test" in text
    assert "ba câu hỏi" in text
