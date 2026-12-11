"""Notes under ideas in discussion and under subtasks: who may write, when, and that they are kept."""

from test_ws import api, login, shared, with_key  # noqa: F401


def team(c):
    owner, _ = login(c, "lan", "Lan")
    with_key(c, owner)
    ws = shared(c, owner)
    member, _ = login(c, "minh", "Minh")
    with_key(c, member)
    joined = c.post("/api/v1/join-requests", headers=member, json={"code": ws["joinCode"]})
    assert joined.status_code == 201, joined.text
    approved = c.patch(f"/api/v1/join-requests/{joined.json()['id']}", headers=owner, json={"status": "approved"})
    assert approved.status_code == 200, approved.text
    return f"/api/v1/workspaces/{ws['id']}", owner, member


def comment(c, path, headers, text="Cần thêm số liệu"):
    return c.post(f"{path}/comments", headers=headers, json={"text": text})


def idea_comments(c, base, headers):
    columns = c.get(f"{base}/board", headers=headers).json()["columns"]
    return [row["text"] for column in columns for item in column["items"] for row in item["comments"]]


def test_should_let_a_member_note_an_idea_only_while_it_is_discussed(api):
    base, owner, member = team(api)
    api.post(f"{base}/board", headers=member, json={"body": "Làm demo"})
    assert comment(api, f"{base}/board/1", member).status_code == 409
    api.put(f"{base}/board/1/status", headers=owner, json={"status": "discussing"})
    assert comment(api, f"{base}/board/1", member).status_code == 201
    api.put(f"{base}/board/1/decision", headers=owner, json={"decision": "rejected", "reason": "Chưa kịp"})
    assert comment(api, f"{base}/board/1", member).status_code == 409
    assert idea_comments(api, base, owner) == ["Cần thêm số liệu"]


def test_should_note_subtasks_only_and_drop_notes_with_the_task(api):
    base, owner, member = team(api)
    api.post(f"{base}/tasks", headers=owner, json={"body": "Viết báo cáo"})
    api.post(f"{base}/tasks", headers=owner, json={"body": "Viết mở đầu", "parentNumber": 1})
    assert comment(api, f"{base}/tasks/1", member).status_code == 409
    assert comment(api, f"{base}/tasks/2", member, "   ").status_code == 400
    assert comment(api, f"{base}/tasks/2", member).status_code == 201
    rows = api.get(f"{base}/tasks", headers=owner).json()["tasks"]
    assert [len(row["comments"]) for row in rows] == [0, 1]
    assert rows[1]["comments"][0]["authorName"] == "Minh"
    assert api.delete(f"{base}/tasks/1", headers=owner).status_code == 204
