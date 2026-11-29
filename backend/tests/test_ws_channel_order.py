"""Checks the owner's channel ordering and the unread counts on the rail and the channel list."""

from tests.test_ws import api, login, post, team  # noqa: F401


def channel_names(api, h, ws):
    return [c["name"] for c in api.get(f"/api/v1/workspaces/{ws['id']}", headers=h).json()["channels"]]


def test_should_list_new_channels_after_existing_ones(team):
    api, lan, long, ws = team
    for name in ("zeta", "alpha"):
        assert api.post(f"/api/v1/workspaces/{ws['id']}/channels", headers=lan, json={"name": name}).status_code == 201
    assert channel_names(api, long, ws) == ["chung", "zeta", "alpha"]


def test_should_show_every_member_the_order_the_owner_dragged(team):
    api, lan, long, ws = team
    api.post(f"/api/v1/workspaces/{ws['id']}/channels", headers=lan, json={"name": "y-tuong"})
    ids = {c["name"]: c["id"] for c in api.get(f"/api/v1/workspaces/{ws['id']}", headers=lan).json()["channels"]}
    r = api.put(f"/api/v1/workspaces/{ws['id']}/channel-order", headers=lan,
                json={"channelIds": [ids["y-tuong"], ids["chung"]]})
    assert r.status_code == 200, r.text
    assert [c["name"] for c in r.json()] == ["y-tuong", "chung"]
    assert channel_names(api, long, ws) == ["y-tuong", "chung"]
    rail = api.get("/api/v1/me/badges", headers=long).json()["workspaces"][0]
    assert [c["id"] for c in rail["channels"]] == [ids["y-tuong"], ids["chung"]]


def test_should_refuse_channel_order_from_a_member(team):
    api, lan, long, ws = team
    ids = [c["id"] for c in api.get(f"/api/v1/workspaces/{ws['id']}", headers=lan).json()["channels"]]
    r = api.put(f"/api/v1/workspaces/{ws['id']}/channel-order", headers=long, json={"channelIds": ids})
    assert r.status_code == 403


def test_should_refuse_channel_order_that_misses_a_channel(team):
    api, lan, _, ws = team
    api.post(f"/api/v1/workspaces/{ws['id']}/channels", headers=lan, json={"name": "y-tuong"})
    first = api.get(f"/api/v1/workspaces/{ws['id']}", headers=lan).json()["channels"][0]["id"]
    r = api.put(f"/api/v1/workspaces/{ws['id']}/channel-order", headers=lan, json={"channelIds": [first]})
    assert r.status_code == 400 and r.json()["error"]["code"] == "CHANNEL_ORDER_MISMATCH"


def test_should_count_unread_messages_per_channel_and_workspace(team):
    api, lan, long, ws = team
    api.post(f"/api/v1/workspaces/{ws['id']}/channels", headers=lan, json={"name": "y-tuong"})
    for text in ("một", "hai", "ba"):
        post(api, lan, ws, text)
    post(api, lan, ws, "bốn", ch="y-tuong")
    rail = api.get("/api/v1/me/badges", headers=long).json()["workspaces"][0]
    assert rail["unreadCount"] == 4
    assert [c["unreadCount"] for c in rail["channels"]] == [3, 1]
    channels = api.get(f"/api/v1/workspaces/{ws['id']}", headers=long).json()["channels"]
    assert [c["unreadCount"] for c in channels] == [3, 1]
    assert api.get("/api/v1/me/badges", headers=lan).json()["workspaces"][0]["unreadCount"] == 0
