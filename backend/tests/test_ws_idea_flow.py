"""Decided ideas drive the work: tasks carry them out, the brief follows the board and agents see open ideas."""

from test_ws import add_member, api, login, post, team, with_key  # noqa: F401


def board(api, h, ws):
    return api.get(f"/api/v1/workspaces/{ws['id']}/board", headers=h).json()


def create_task(api, h, ws, body, **kw):
    return api.post(f"/api/v1/workspaces/{ws['id']}/tasks", headers=h, json={"body": body, **kw})


def move(api, h, ws, number, status):
    return api.put(f"/api/v1/workspaces/{ws['id']}/tasks/{number}/status", headers=h, json={"status": status})


def test_should_create_task_from_decided_idea_and_track_its_progress(team):
    api, lan, long, ws = team
    post(api, lan, ws, "/idea Dùng Z3")
    post(api, lan, ws, "/decide #1 chốt nhanh")

    first = create_task(api, lan, ws, "Cài Z3", ideaNumber=1)
    second = create_task(api, lan, ws, "Viết bộ kiểm thử", ideaNumber=1)
    assert first.status_code == 201 and first.json()["ideaNumber"] == 1
    assert move(api, lan, ws, first.json()["number"], "done").status_code == 200

    decided = board(api, long, ws)["columns"][2]["items"][0]
    assert decided["progress"] == {"total": 2, "done": 1}
    assert [t["body"] for t in decided["tasks"]] == ["Cài Z3", "Viết bộ kiểm thử"]
    assert second.json()["ideaNumber"] == 1


def test_should_refuse_task_from_idea_not_yet_decided(team):
    api, lan, _, ws = team
    post(api, lan, ws, "/idea Dùng Coq")
    r = create_task(api, lan, ws, "Cài Coq", ideaNumber=1)
    assert r.status_code == 409 and r.json()["error"]["code"] == "IDEA_NOT_DECIDED"


def test_should_announce_the_idea_a_new_task_comes_from(team):
    api, lan, long, ws = team
    post(api, lan, ws, "/idea Dùng Lean")
    post(api, lan, ws, "/decide #1 chốt gọn")
    create_task(api, lan, ws, "Cài Lean", ideaNumber=1)
    messages = api.get(f"/api/v1/workspaces/{ws['id']}/channels/chung/messages", headers=long).json()["messages"]
    assert any("(từ ý #1)" in x["text"] for x in messages)


def test_should_keep_brief_in_step_with_board_and_task_progress(team):
    api, lan, long, ws = team
    post(api, lan, ws, "/idea Dùng Z3")
    post(api, lan, ws, "/decide #1 chốt nhanh")
    task = create_task(api, lan, ws, "Cài Z3", ideaNumber=1).json()
    move(api, lan, ws, task["number"], "done")

    brief = api.get(f"/api/v1/workspaces/{ws['id']}/brief", headers=long).json()
    assert brief["isLive"] and brief["decided"][0]["progress"] == {"total": 1, "done": 1}
    assert "xong 1/1" in brief["markdown"]


def test_should_give_agents_ideas_still_under_discussion(team):
    api, lan, _, ws = team
    post(api, lan, ws, "/idea Dùng Z3")
    post(api, lan, ws, "/idea Dùng Coq")
    api.put(f"/api/v1/workspaces/{ws['id']}/board/2/status", headers=lan, json={"status": "discussing"})

    conv = api.post("/api/v1/conversations", headers=lan, json={"workspaceId": ws["id"]}).json()
    out = api.get(f"/api/v1/conversations/{conv['id']}/context", headers=lan).json()
    assert [(x["number"], x["status"]) for x in out["context"]["discussing"]] == [(1, "proposed"), (2, "discussing")]
    assert "chưa chốt" in out["system"] and "#2 Dùng Coq (đang bàn)" in out["system"]


def write(api, h, ws, body, **kw):
    return api.post(f"/api/v1/workspaces/{ws['id']}/board/decisions", headers=h, json={"body": body, **kw})


def test_should_let_owner_write_decided_idea_by_hand(team):
    api, lan, long, ws = team
    r = write(api, lan, ws, "Nộp bản demo trước 20/12")
    assert r.status_code == 201
    item = r.json()
    assert item["status"] == "decided" and item["reason"] is None and item["deciderName"] == "Lan"
    assert board(api, long, ws)["columns"][2]["items"][0]["body"] == "Nộp bản demo trước 20/12"
    messages = api.get(f"/api/v1/workspaces/{ws['id']}/channels/chung/messages", headers=long).json()["messages"]
    assert any("Lan đã chốt ý #1" in x["text"] for x in messages)
    brief = api.get(f"/api/v1/workspaces/{ws['id']}/brief.md", headers=long).text
    assert "**#1 Nộp bản demo trước 20/12**." in brief and "Vì" not in brief.split("## Đã chốt")[1].split("##")[0]


def test_should_rewrite_members_messages_into_a_credited_decision(team):
    api, lan, long, ws = team
    first = post(api, long, ws, "Mình nghĩ nên dùng Z3")[0]
    second = post(api, long, ws, "Coq thì nặng quá")[0]
    r = write(api, lan, ws, "Dùng Z3, bỏ Coq", reason="Nhẹ hơn", sourceMessageIds=[first["id"], second["id"]])
    assert r.status_code == 201
    item = r.json()
    assert item["authorName"] == "Lan viết lại từ tin của Long" and item["reason"] == "Nhẹ hơn"
    assert item["source"]["messageId"] == first["id"]


def test_should_refuse_written_decision_from_member_or_foreign_message(team):
    api, lan, long, ws = team
    assert write(api, long, ws, "Tự chốt").status_code == 403
    assert write(api, lan, ws, "x", sourceMessageIds=["m_missing"]).status_code == 404
    assert write(api, lan, ws, "   ").json()["error"]["code"] == "EMPTY"
