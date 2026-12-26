# Runs the Lab 2 unit cases of _history by calling it directly.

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


def check_history_sent_to_agent(turns, expected):
    assert _history(turns) == expected


class TestHistory:
    def test_history_utcid01_keeps_order(self):
        check_history_sent_to_agent(
            [question("Hỏi 1"), answer("Đáp 1"), question("Hỏi 2")],
            [{"role": "user", "content": "Hỏi 1"}, {"role": "assistant", "content": "Đáp 1"},
             {"role": "user", "content": "Hỏi 2"}])

    def test_history_utcid02_drops_failed_answer_and_its_question(self):
        check_history_sent_to_agent(
            [question("Hỏi 1"), answer("Mất mạng", error="network"), question("Hỏi 1 lại")],
            [{"role": "user", "content": "Hỏi 1 lại"}])

    def test_history_utcid03_merges_two_answers(self):
        check_history_sent_to_agent(
            [question("Hỏi 1"), answer("Đáp 1"), answer("Bổ sung")],
            [{"role": "user", "content": "Hỏi 1"}, {"role": "assistant", "content": "Đáp 1\n\nBổ sung"}])

    def test_history_utcid04_cuts_41_turns_to_39_messages(self):
        check_history_sent_to_agent([*TWENTY_PAIRS, QUESTION_21], to_messages([*TWENTY_PAIRS[2:], QUESTION_21]))
