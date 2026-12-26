# Reshapes backend JSON into the compact, speaker-labelled answers a model reads well.
import json
from typing import Any

from app.config import settings


def clip(value: str, limit: int) -> tuple[str, bool]:
    """Cut a long text at the limit and say so, so the model knows it is reading an excerpt."""
    if len(value) <= limit:
        return value, False
    return value[: limit - 1].rstrip() + "…", True


def fit(payload: Any) -> str:
    """The final guard on every tool result: a serialised body no longer than MCP_MAX_RESULT_CHARS."""
    text = (
        payload if isinstance(payload, str) else json.dumps(payload, ensure_ascii=False)
    )
    if len(text) <= settings.max_result_chars:
        return text
    cut, _ = clip(text, settings.max_result_chars)
    return (
        cut
        + f"\n[đã cắt: kết quả dài {len(text)} ký tự, trần là {settings.max_result_chars}]"
    )


def whoami(me: dict) -> dict:
    """Who the token belongs to. The key is only ever its last four characters."""
    key = me.get("key") or {}
    user = me.get("user") or {}
    return {
        "user": {"id": user.get("id"), "displayName": user.get("displayName")},
        "personalWorkspaceId": me.get("personalWorkspaceId"),
        "agent": me.get("agent"),
        "hasKey": bool(key),
        "keyLast4": key.get("keyLast4"),
        "model": key.get("model"),
        "home": me.get("home"),
    }


def workspaces(me: dict) -> dict:
    """The workspaces this person is in, with the dots the rail shows. Channel names come from get_workspace."""
    out = []
    for ws in me.get("workspaces", []):
        row = {
            "id": ws.get("id"),
            "name": ws.get("name"),
            "role": ws.get("role"),
            "unread": ws.get("unreadCount", 0),
            "mentioned": ws.get("mentioned", 0),
            "pendingRequests": ws.get("pendingRequests", 0),
            "channelCount": len(ws.get("channels") or []),
        }
        if ws.get("brief"):
            row["brief"], _ = clip(ws["brief"], 200)
        out.append(row)
    return {
        "personalWorkspaceId": me.get("personalWorkspaceId"),
        "workspaces": out,
        "count": len(out),
    }


def workspace(ws: dict) -> dict:
    """One workspace with the names an answer needs to attribute a quote."""
    members = []
    for x in ws.get("members") or []:
        user = x.get("user") or {}
        agent = x.get("agent")
        members.append(
            {
                "id": user.get("id"),
                "name": user.get("displayName"),
                "role": x.get("role"),
                "teamRole": x.get("teamRole"),
                "agent": (agent or {}).get("label") if agent else None,
            }
        )
    return {
        "id": ws.get("id"),
        "name": ws.get("name"),
        "brief": ws.get("brief"),
        "visibility": ws.get("visibility"),
        "myRole": ws.get("myRole"),
        "myName": ws.get("myName"),
        "myTeamRole": ws.get("myTeamRole"),
        "members": members,
        "channels": [
            {"id": c.get("id"), "name": c.get("name")} for c in ws.get("channels") or []
        ],
    }


def board(data: dict, column: str | None = None) -> dict:
    """The idea board, column by column. An idea keeps the name of whoever put it up, agent included."""
    columns = {}
    for col in data.get("columns") or []:
        status = col.get("status")
        if column and status != column:
            continue
        columns[status] = {
            "title": col.get("title"),
            "items": [_card(x) for x in col.get("items") or []],
        }
    out: dict[str, Any] = {"columns": columns}
    if not column:
        out["notes"] = [_card(x) for x in data.get("notes") or []]
    return out


def _card(item: dict) -> dict:
    card = {
        "number": item.get("number"),
        "kind": item.get("kind"),
        "body": item.get("body"),
        "status": item.get("status"),
        "author": item.get("authorName"),
        "at": item.get("at"),
    }
    if item.get("reason"):
        card["reason"] = item["reason"]
    decided = item.get("decidedBy")
    if item.get("deciderName"):
        card["decidedBy"] = item.get("deciderName")
        card["decidedAt"] = decided.get("at") if isinstance(decided, dict) else None
    if item.get("parts"):
        # A pinned message with both a person's words and an agent's card keeps the two speakers apart.
        card["parts"] = [
            {
                "speaker": p.get("speakerLabel") or p.get("speaker"),
                "text": p.get("text"),
                "partial": p.get("partial"),
                "edited": p.get("edited"),
            }
            for p in item["parts"]
        ]
    return card


def brief(data: dict) -> dict:
    """The latest brief, cut to the configured ceiling, with what it was cut from."""
    text = data.get("markdown") or ""
    body, truncated = clip(text, settings.brief_max_chars)
    built_by = data.get("builtBy") or {}
    return {
        "builtAt": data.get("builtAt"),
        "builtBy": built_by.get("displayName"),
        "memberCount": data.get("memberCount"),
        "format": "markdown",
        "content": body,
        "truncated": truncated,
        "fullLength": len(text),
        "resourceUri": f"specgate://workspace/{data.get('workspaceId')}/brief",
        "counts": {
            k: len(data.get(k) or [])
            for k in ("decided", "rejected", "discussing", "notes")
        },
    }


def tasks(
    data: dict,
    status: str | None = None,
    assignee_id: str | None = None,
    unassigned: bool = False,
) -> dict:
    """The task board: who holds what, the deadline, and whether it has passed."""
    rows = []
    for t in data.get("tasks") or []:
        holder = t.get("assignee") or {}
        if status and t.get("status") != status:
            continue
        if assignee_id and holder.get("id") != assignee_id:
            continue
        if unassigned and holder.get("id"):
            continue
        rows.append(
            {
                "number": t.get("number"),
                "body": t.get("body"),
                "status": t.get("status"),
                "assignee": holder.get("displayName"),
                "assigneeId": holder.get("id"),
                "parentNumber": t.get("parentNumber"),
                "locked": t.get("locked", False),
                "dueAt": t.get("dueAt"),
                "isOverdue": t.get("isOverdue", False),
                "createdBy": t.get("createdBy"),
            }
        )
    return {"locked": data.get("locked", False), "tasks": rows, "returned": len(rows)}


def messages(data: dict, limit: int) -> dict:
    """A page of channel messages, flattened to plain text that keeps who said what."""
    rows = [m for m in data.get("messages") or [] if not m.get("isDeleted")]
    page = rows[-limit:] if len(rows) > limit else rows
    return {
        "channel": (data.get("channel") or {}).get("name"),
        "messages": [
            {
                "seq": m.get("seq"),
                "sender": m.get("senderName"),
                "senderKind": m.get("senderKind"),
                "agentModel": m.get("agentModel"),
                "text": m.get("text"),
                "at": m.get("at"),
                "replyTo": (m.get("replyTo") or {}).get("speaker"),
                "cards": [_card_of(c) for c in m.get("cards") or []] or None,
            }
            for m in page
        ],
        "nextCursor": data.get("lastSeq"),
        "prevCursor": data.get("firstSeq"),
        "returned": len(page),
        "truncated": len(rows) > len(page),
    }


def posted(data: dict) -> dict:
    """What a write put in the channel: the caller's message and any system reply it triggered."""
    return messages(data, max(len(data.get("messages") or []), 1))


def board_item(item: dict) -> dict:
    """One card just added to the idea board, in the same shape get_board returns."""
    return _card(item)


def answer(conversation_id: str, turn: dict) -> dict:
    """The personal agent's answer, with the ids send_answer_to_channel needs and the name its words carry."""
    return {
        "conversationId": conversation_id,
        "turnId": turn.get("id"),
        "speaker": turn.get("postAs"),
        "model": turn.get("model"),
        "text": turn.get("text"),
    }


def _card_of(card: dict) -> dict:
    """A quote or summary card keeps its own speaker and its edit marks; the model must see them."""
    return {
        "kind": card.get("kind"),
        "speaker": card.get("speakerLabel") or card.get("speaker"),
        "label": card.get("label"),
        "partial": card.get("partial"),
        "edited": card.get("edited"),
        "text": card.get("text"),
    }


def context(data: dict, include_system: bool = False) -> dict:
    """What the personal agent would read for this conversation, so a harness sees the same frame."""
    out = {
        "linked": data.get("linked"),
        "context": data.get("context"),
        "documents": [
            {
                "name": d.get("fileName"),
                "chars": d.get("charCount"),
                "truncated": d.get("truncated"),
            }
            for d in data.get("documents") or []
        ],
    }
    if include_system:
        out["system"] = data.get("system")
    return out


def highlights(data: dict) -> dict:
    """The caller's own highlights, each keeping the speaker of the passage it came from."""
    groups = []
    for g in data.get("groups") or []:
        groups.append(
            {
                "workspaceId": g.get("workspaceId"),
                "workspaceName": g.get("workspaceName"),
                "items": [
                    {
                        "id": h.get("id"),
                        "label": h.get("label"),
                        "text": h.get("text"),
                        "speaker": h.get("speaker"),
                        "note": h.get("note"),
                        "channelName": h.get("channelName"),
                        "at": h.get("at"),
                    }
                    for h in g.get("highlights") or []
                ],
            }
        )
    return {"groups": groups, "total": data.get("total"), "limit": data.get("limit")}


def join_requests(mine: list[dict], waiting: dict | None) -> dict:
    """Requests this person sent, plus the ones waiting on them as an owner. Approving stays on the website."""

    def row(r: dict) -> dict:
        return {
            "id": r.get("id"),
            "workspaceName": r.get("workspaceName"),
            "userName": (r.get("user") or {}).get("displayName"),
            "status": r.get("status"),
            "via": r.get("via"),
            "message": r.get("message"),
            "at": r.get("at"),
        }

    out: dict[str, Any] = {"mine": [row(r) for r in mine]}
    if waiting is not None:
        # The owner's page splits the queue from the history; only the queue is actionable.
        out["waitingForMe"] = [row(r) for r in waiting.get("pending") or []]
        out["processed"] = len(waiting.get("history") or [])
    return out
