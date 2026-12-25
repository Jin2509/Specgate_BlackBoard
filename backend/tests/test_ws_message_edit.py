"""Editing and deleting channel messages, and removing old files to stay under the file limit."""

from app.config import settings
from test_ws import api  # noqa: F401
from test_ws_comments import team
from test_ws_documents import make_docx, upload


def channel(c):
    base, owner, member = team(c)
    return base, f"{base}/channels/chung", owner, member


def post(c, path, headers, text, **extra):
    r = c.post(f"{path}/messages", headers=headers, json={"text": text, **extra})
    assert r.status_code == 201, r.text
    return r.json()["messages"][0]


def stored(c, path, headers, message_id):
    rows = c.get(f"{path}/messages", headers=headers).json()["messages"]
    return next(row for row in rows if row["id"] == message_id)


def test_should_mark_a_message_as_edited_when_its_sender_rewrites_it(api):
    _, path, owner, member = channel(api)
    msg = post(api, path, member, "Bản nháp")
    r = api.patch(f"{path}/messages/{msg['id']}", headers=member, json={"text": "  Hỏi @Lan  "})
    assert r.status_code == 200, r.text
    seen = stored(api, path, owner, msg["id"])
    assert (seen["text"], seen["isEdited"], seen["seq"]) == ("Hỏi @Lan", True, msg["seq"])
    assert {"t": "mention", "v": "Lan"} in seen["body"]


def test_should_refuse_to_edit_or_delete_another_persons_message(api):
    _, path, owner, member = channel(api)
    msg = post(api, path, member, "Của Minh")
    assert api.patch(f"{path}/messages/{msg['id']}", headers=owner, json={"text": "Khác"}).status_code == 403
    assert api.delete(f"{path}/messages/{msg['id']}", headers=owner).status_code == 403
    assert stored(api, path, member, msg["id"])["text"] == "Của Minh"


def test_should_refuse_an_edit_that_is_empty_or_involves_a_command(api):
    _, path, _, member = channel(api)
    plain = post(api, path, member, "Chào")
    command = post(api, path, member, "/note Nhớ nộp bài")
    assert api.patch(f"{path}/messages/{plain['id']}", headers=member, json={"text": "  "}).status_code == 400
    assert api.patch(f"{path}/messages/{plain['id']}", headers=member, json={"text": "/help"}).status_code == 400
    assert api.patch(f"{path}/messages/{command['id']}", headers=member, json={"text": "Khác"}).status_code == 409


def test_should_drop_the_words_of_a_deleted_message_everywhere(api):
    base, path, owner, member = channel(api)
    msg = post(api, path, member, "Mật khẩu là abc")
    reply = post(api, path, owner, "Xoá đi nhé", replyToId=msg["id"])
    assert api.delete(f"{path}/messages/{msg['id']}", headers=member).status_code == 204

    seen = stored(api, path, owner, msg["id"])
    assert (seen["isDeleted"], seen["text"], seen["body"]) == (True, "", [])
    assert stored(api, path, owner, reply["id"])["replyTo"] == {
        "id": msg["id"], "speaker": "Minh", "text": "", "isDeleted": True}
    assert msg["id"] not in api.get(f"{path}/messages", headers=member).json()["ownMessageIds"]
    highlight = {"segments": [{"messageId": msg["id"], "text": "Mật khẩu"}], "label": "important"}
    assert api.post(f"{path}/highlights", headers=owner, json=highlight).status_code == 404
    again = api.post(f"{path}/messages", headers=owner, json={"text": "Hả", "replyToId": msg["id"]})
    assert again.status_code == 404
    assert api.delete(f"{path}/messages/{msg['id']}", headers=member).status_code == 404


def test_should_not_count_a_deleted_message_as_unread(api):
    base, path, owner, member = channel(api)
    api.get(f"{path}/messages", headers=owner)
    msg = post(api, path, member, "Tin mới")
    unread = lambda: api.get(base, headers=owner).json()["channels"][0]["unreadCount"]  # noqa: E731
    before = unread()
    api.delete(f"{path}/messages/{msg['id']}", headers=member)
    assert unread() == before - 1


def test_should_delete_the_text_of_a_file_posted_to_the_channel(api):
    _, path, owner, member = channel(api)
    r = api.post(f"{path}/documents", headers=member, files={"file": ("a.docx", make_docx("Đề tài", "Nội dung"))})
    assert r.status_code == 201, r.text
    msg = r.json()["messages"][0]
    assert api.delete(f"{path}/messages/{msg['id']}", headers=member).status_code == 204
    assert "attachment" not in stored(api, path, owner, msg["id"])


def test_should_accept_a_new_file_after_an_old_one_is_removed(api):
    _, _, owner, _ = channel(api)
    conversation = api.post("/api/v1/conversations", headers=owner, json={}).json()["id"]
    ids = [upload(api, owner, conversation, "a.docx", make_docx("Đề tài", "Nội dung")).json()["id"] for _ in range(settings.documents_per_conversation_max)]
    assert upload(api, owner, conversation, "a.docx", make_docx("Đề tài", "Nội dung")).status_code == 409
    assert api.delete(f"/api/v1/conversations/{conversation}/documents/{ids[0]}", headers=owner).status_code == 204
    assert upload(api, owner, conversation, "a.docx", make_docx("Đề tài", "Nội dung")).status_code == 201
