"""Ideas as posts: threaded comments, unread marks and putting a closed idea back into discussion."""

from test_ws import api, login  # noqa: F401
from test_ws_comments import comment, team


def ideas(c, base, headers):
    columns = c.get(f"{base}/board", headers=headers).json()["columns"]
    return {item["number"]: item for column in columns for item in column["items"]}


def post_idea(c, base, headers, body="Làm demo"):
    assert c.post(f"{base}/board", headers=headers, json={"body": body}).status_code == 201


def decide(c, base, headers, decision="decided"):
    r = c.put(f"{base}/board/1/decision", headers=headers, json={"decision": decision, "reason": "Đủ nhanh"})
    assert r.status_code == 200, r.text


def reopen(c, base, headers, reason="Có số liệu mới"):
    return c.post(f"{base}/board/1/reopen", headers=headers, json={"reason": reason})


def test_should_start_every_idea_in_discussion(api):
    base, _, member = team(api)
    post_idea(api, base, member)
    assert ideas(api, base, member)[1]["status"] == "discussing"


def test_should_reply_one_level_deep(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    comment(api, f"{base}/board/1", member)
    first = ideas(api, base, owner)[1]["comments"][0]
    path = f"{base}/board/1/comments"
    assert api.post(path, headers=owner, json={"text": "Đồng ý", "parentId": first["id"]}).status_code == 201
    reply = ideas(api, base, owner)[1]["comments"][1]
    assert reply["parentId"] == first["id"]
    deeper = api.post(path, headers=owner, json={"text": "x", "parentId": reply["id"]})
    assert deeper.json()["error"]["code"] == "REPLY_TOO_DEEP"
    assert api.post(path, headers=owner, json={"text": "x", "parentId": 999}).status_code == 404


def test_should_let_only_the_author_edit_and_the_author_or_owner_delete(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    comment(api, f"{base}/board/1", member)
    path = f"{base}/board/1/comments/{ideas(api, base, owner)[1]['comments'][0]['id']}"
    assert api.patch(path, headers=owner, json={"text": "Sửa hộ"}).status_code == 403
    assert api.patch(path, headers=member, json={"text": "Đã bổ sung"}).status_code == 204
    edited = ideas(api, base, owner)[1]["comments"][0]
    assert edited["text"] == "Đã bổ sung" and edited["isEdited"]
    comment(api, f"{base}/board/1", owner, "Của chủ")
    owners = ideas(api, base, owner)[1]["comments"][1]["id"]
    assert api.delete(f"{base}/board/1/comments/{owners}", headers=member).status_code == 403
    assert api.delete(path, headers=owner).status_code == 204
    assert [c["text"] for c in ideas(api, base, owner)[1]["comments"]] == ["Của chủ"]


def test_should_keep_replies_of_a_deleted_comment(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    comment(api, f"{base}/board/1", member)
    parent = ideas(api, base, owner)[1]["comments"][0]["id"]
    api.post(f"{base}/board/1/comments", headers=owner, json={"text": "Trả lời", "parentId": parent})
    api.delete(f"{base}/board/1/comments/{parent}", headers=member)
    item = ideas(api, base, owner)[1]
    assert [(c["text"], c["isDeleted"]) for c in item["comments"]] == [("", True), ("Trả lời", False)]
    assert item["commentCount"] == 1


def test_should_freeze_comments_once_the_idea_is_closed(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    comment(api, f"{base}/board/1", member)
    path = f"{base}/board/1/comments/{ideas(api, base, owner)[1]['comments'][0]['id']}"
    decide(api, base, owner)
    assert api.patch(path, headers=member, json={"text": "muộn"}).status_code == 409
    assert api.delete(path, headers=owner).status_code == 409


def test_should_mark_comments_of_others_unread_until_opened(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    comment(api, f"{base}/board/1", member)
    assert ideas(api, base, owner)[1]["hasUnread"] is True
    assert ideas(api, base, member)[1]["hasUnread"] is False
    assert api.post(f"{base}/board/1/read", headers=owner).status_code == 204
    assert ideas(api, base, owner)[1]["hasUnread"] is False
    comment(api, f"{base}/board/1", member, "Thêm nữa")
    assert ideas(api, base, owner)[1]["hasUnread"] is True


def test_should_reopen_a_closed_idea_and_keep_the_undone_decision(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    for decision in ("decided", "rejected"):
        decide(api, base, owner, decision)
        assert reopen(api, base, owner).status_code == 200
    item = ideas(api, base, member)[1]
    assert item["status"] == "discussing" and item["reason"] is None and "deciderName" not in item
    assert [r["previousStatus"] for r in item["reopenings"]] == ["decided", "rejected"]
    assert item["reopenings"][0]["previousReason"] == "Đủ nhanh"
    assert item["reopenings"][0]["reason"] == "Có số liệu mới"
    assert comment(api, f"{base}/board/1", member).status_code == 201


def test_should_refuse_reopening_by_a_member_without_reason_or_while_open(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    assert reopen(api, base, owner).status_code == 409
    decide(api, base, owner)
    assert reopen(api, base, member).status_code == 403
    assert reopen(api, base, owner, "  ").json()["error"]["code"] == "REASON_REQUIRED"


def test_should_block_reopening_only_while_a_task_is_unfinished(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    decide(api, base, owner)
    task = api.post(f"{base}/tasks", headers=owner, json={"body": "Cài đặt", "ideaNumber": 1}).json()
    refused = reopen(api, base, owner)
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "IDEA_HAS_OPEN_TASKS"
    api.put(f"{base}/tasks/{task['number']}/status", headers=owner, json={"status": "done"})
    assert reopen(api, base, owner).status_code == 200


def decided_idea_with_task(api):
    base, owner, member = team(api)
    post_idea(api, base, member)
    decide(api, base, owner)
    task = api.post(f"{base}/tasks", headers=owner, json={"body": "Cài đặt", "ideaNumber": 1}).json()
    return base, owner, task


def set_status(api, base, headers, task, status):
    return api.put(f"{base}/tasks/{task['number']}/status", headers=headers, json={"status": status})


def test_should_block_reopening_while_a_subtask_is_unfinished(api):
    base, owner, task = decided_idea_with_task(api)
    child = api.post(f"{base}/tasks", headers=owner, json={"body": "Viết test", "parentNumber": task["number"]}).json()
    set_status(api, base, owner, task, "done")
    refused = reopen(api, base, owner)
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "IDEA_HAS_OPEN_TASKS"
    set_status(api, base, owner, child, "done")
    assert reopen(api, base, owner).status_code == 200


def test_should_not_restart_work_of_an_idea_that_is_no_longer_decided(api):
    base, owner, task = decided_idea_with_task(api)
    set_status(api, base, owner, task, "done")
    reopen(api, base, owner)
    for status in ("todo", "doing"):
        refused = set_status(api, base, owner, task, status)
        assert refused.status_code == 409 and refused.json()["error"]["code"] == "IDEA_NOT_DECIDED"
    child = api.post(f"{base}/tasks", headers=owner, json={"body": "Làm thêm", "parentNumber": task["number"]})
    assert child.status_code == 409
    listed = api.get(f"{base}/tasks", headers=owner).json()["tasks"]
    assert listed[0]["ideaStatus"] == "discussing"
    decide(api, base, owner)
    assert set_status(api, base, owner, task, "doing").status_code == 200

