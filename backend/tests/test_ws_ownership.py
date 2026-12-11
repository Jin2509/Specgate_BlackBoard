"""Handing a shared workspace to another member: who may, and what both people may do afterwards."""

from test_ws import api  # noqa: F401
from test_ws_comments import team


def member_ids(c, base, headers):
    return {row["user"]["displayName"]: row["user"]["id"] for row in c.get(f"{base}/members", headers=headers).json()}


def test_should_swap_the_roles_when_the_owner_hands_over(api):
    base, owner, member = team(api)
    ids = member_ids(api, base, owner)
    assert api.put(f"{base}/owner", headers=owner, json={"userId": ids["Minh"]}).status_code == 200
    roles = {row["user"]["displayName"]: row["role"] for row in api.get(f"{base}/members", headers=member).json()}
    assert roles == {"Lan": "member", "Minh": "owner"}
    assert api.post(f"{base}/tasks", headers=owner, json={"body": "Việc"}).status_code == 403
    assert api.post(f"{base}/tasks", headers=member, json={"body": "Việc"}).status_code == 201
    assert api.delete(f"{base}/members/me", headers=owner).status_code == 204


def test_should_refuse_a_hand_over_by_a_member_or_to_a_stranger(api):
    base, owner, member = team(api)
    ids = member_ids(api, base, owner)
    assert api.put(f"{base}/owner", headers=member, json={"userId": ids["Minh"]}).status_code == 403
    assert api.put(f"{base}/owner", headers=owner, json={"userId": ids["Lan"]}).status_code == 409
    assert api.put(f"{base}/owner", headers=owner, json={"userId": "u_missing"}).status_code == 404
