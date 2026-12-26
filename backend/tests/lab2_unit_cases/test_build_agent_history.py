# Runs the Lab 2 unit cases of BuildAgentHistory by calling _history directly.
import pytest

from app.ws import models as m
from app.ws.routers.conversations import _history


def question(text: str) -> m.Turn:
    return m.Turn(role="user", text=text)


def answer(text: str, error: str | None = None) -> m.Turn:
    return m.Turn(role="assistant", text=text, error=error)


def to_messages(turns: list[m.Turn]) -> list[dict]:
    return [{"role": turn.role, "content": turn.text} for turn in turns]


TWENTY_PAIRS = [turn for number in range(1, 21) for turn in (question(f"Hỏi {number}"), answer(f"Đáp {number}"))]
QUESTION_21 = question("Hỏi 21")


class TestBuildAgentHistory:
    @pytest.mark.parametrize(("turns", "expected"), [
        pytest.param([question("Hỏi 1"), answer("Đáp 1"), question("Hỏi 2")],
                     [{"role": "user", "content": "Hỏi 1"}, {"role": "assistant", "content": "Đáp 1"},
                      {"role": "user", "content": "Hỏi 2"}], id="utcid01-keeps-order"),
        pytest.param([question("Hỏi 1"), answer("Mất mạng", error="network"), question("Hỏi 1 lại")],
                     [{"role": "user", "content": "Hỏi 1 lại"}], id="utcid02-drops-failed-answer-and-its-question"),
        pytest.param([question("Hỏi 1"), question("Hỏi 2")],
                     [{"role": "user", "content": "Hỏi 2"}], id="utcid03-drops-unanswered-question"),
        pytest.param([answer("Chào bạn"), question("Hỏi 1")],
                     [{"role": "user", "content": "Hỏi 1"}], id="utcid04-drops-leading-answer"),
        pytest.param([question("Hỏi 1"), answer("Đáp 1"), answer("Bổ sung")],
                     [{"role": "user", "content": "Hỏi 1"}, {"role": "assistant", "content": "Đáp 1\n\nBổ sung"}],
                     id="utcid05-merges-two-answers"),
        pytest.param(TWENTY_PAIRS, to_messages(TWENTY_PAIRS), id="utcid06-keeps-40-turns"),
        pytest.param([*TWENTY_PAIRS, QUESTION_21], to_messages([*TWENTY_PAIRS[2:], QUESTION_21]),
                     id="utcid07-cuts-41-turns-to-39-messages"),
        pytest.param([], [], id="utcid08-returns-nothing-for-empty-list"),
    ])
    def test_history_sent_to_agent(self, turns, expected):
        assert _history(turns) == expected
