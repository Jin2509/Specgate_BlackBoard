# Drives the real API as one account, on a simulated clock so the seeded history reads as two weeks of work.
from datetime import datetime, timedelta, timezone
from itertools import cycle

from fastapi.testclient import TestClient

from app.config import settings
from app.ws import models as m
from app.ws.security import issue_session

HISTORY_DAYS = 14
# 09:00 and 20:00 in Vietnam, when the team is taken to have talked.
SESSION_HOURS_UTC = (2, 13)
MESSAGE_GAPS_MINUTES = cycle((2, 5, 3, 8, 4))


class SeedClock(datetime):
    """Stands in for `datetime` inside the models module, so every default timestamp follows the story."""

    current: datetime

    @classmethod
    def now(cls, tz=None) -> datetime:
        cls.current += timedelta(milliseconds=5)
        return cls.current

    @classmethod
    def start(cls) -> None:
        first_day = datetime.now(timezone.utc) - timedelta(days=HISTORY_DAYS)
        cls.current = first_day.replace(hour=SESSION_HOURS_UTC[0], minute=0, second=0, microsecond=0)
        m.datetime = cls

    @classmethod
    def stop(cls) -> None:
        m.datetime = datetime

    @classmethod
    def advance(cls, **delta: float) -> None:
        cls.current += timedelta(**delta)

    @classmethod
    def next_session(cls) -> None:
        hour = cls.current.replace(minute=0, second=0, microsecond=0)
        slots = ((hour + timedelta(days=day)).replace(hour=start) for day in (0, 1) for start in SESSION_HOURS_UTC)
        cls.current = next(slot for slot in slots if slot > cls.current)

    @classmethod
    def jump_to_recent(cls, hours_ago: float) -> None:
        """Moves forward only, so the history stays in order."""
        cls.current = max(cls.current, datetime.now(timezone.utc) - timedelta(hours=hours_ago))


class Actor:
    """One signed-in account. A refused request stops the seed, because it means the data breaks a business rule."""

    def __init__(self, client: TestClient, user_id: str) -> None:
        self.client = client
        self.id = user_id
        self._headers = {"Authorization": f"Bearer {issue_session(user_id)}"}

    def call(self, method: str, path: str, json: dict | None = None) -> object:
        response = self.client.request(method, f"{settings.api_prefix}{path}", json=json, headers=self._headers)
        if response.status_code >= 400:
            raise RuntimeError(f"{method} {path}: {response.status_code} {response.text}")
        return response.json() if response.content else None

    def post(self, workspace_id: str, channel_id: str, text: str, **extra: object) -> list[dict]:
        """Send a message or a command; the system replies come after the message itself."""
        SeedClock.advance(minutes=next(MESSAGE_GAPS_MINUTES))
        path = f"/workspaces/{workspace_id}/channels/{channel_id}/messages"
        return self.call("POST", path, {"text": text, **extra})["messages"]

    def say(self, workspace_id: str, channel_id: str, text: str, **extra: object) -> dict:
        return self.post(workspace_id, channel_id, text, **extra)[0]
