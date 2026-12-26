# Runs the Lab 2 unit cases of ClassifyPassage by calling passage_status directly.
import pytest

from app.ws.service import passage_status

SOURCE = "SQLite đủ cho đồ án. Postgres cần khi triển khai. Nên chạy thêm 40 tác vụ."
BOLD_SOURCE = "SQLite đủ cho đồ án. **Postgres** cần khi triển khai. Nên chạy thêm 40 tác vụ."
TWO_LINES = "Ý 1: dùng SQLite\nÝ 2: dùng Postgres"
MIDDLE_SENTENCE = "Postgres cần khi triển khai."
TABLE = "| Công cụ | Ưu điểm |\n| --- | --- |\n| SQLite | Nhẹ |"


def to_status(edited: bool, partial: bool, cut_start: bool, cut_end: bool) -> dict[str, bool]:
    return {"edited": edited, "partial": partial, "cutStart": cut_start, "cutEnd": cut_end}


VERBATIM = to_status(False, False, False, False)
WHOLE_MIDDLE_SENTENCE = to_status(False, False, True, True)
EDITED = to_status(True, False, False, False)


class TestClassifyPassage:
    @pytest.mark.parametrize(("source", "saved_text", "expected"), [
        pytest.param(SOURCE, SOURCE, VERBATIM, id="utcid01-whole-source"),
        pytest.param(SOURCE, MIDDLE_SENTENCE, WHOLE_MIDDLE_SENTENCE, id="utcid02-middle-sentence"),
        pytest.param(SOURCE, "Postgres cần khi", to_status(False, True, True, True), id="utcid03-cut-mid-sentence"),
        pytest.param(SOURCE, "Postgres   cần khi\ntriển khai.", WHOLE_MIDDLE_SENTENCE, id="utcid04-extra-spaces"),
        pytest.param(BOLD_SOURCE, MIDDLE_SENTENCE, WHOLE_MIDDLE_SENTENCE, id="utcid05-bold-source"),
        pytest.param(SOURCE, "Postgres cần khi demo.", EDITED, id="utcid06-word-changed"),
        pytest.param(SOURCE, "SQLite cho đồ án.", EDITED, id="utcid07-word-removed"),
        pytest.param(TWO_LINES, "Ý 1: dùng SQLite", to_status(False, False, False, True), id="utcid08-first-line"),
        pytest.param(TABLE, "SQLiteNhẹ", to_status(False, True, True, True), id="utcid10-two-table-cells"),
    ])
    def test_passage_compared_with_source(self, source, saved_text, expected):
        assert passage_status(source, source, saved_text) == expected

    def test_utcid09_uses_first_saved_text_without_source(self):
        text = "Đủ dùng cho đồ án."

        assert passage_status(None, text, text) == VERBATIM

    def test_utcid11_accepts_empty_passage_without_any_source(self):
        assert passage_status(None, "", "") == VERBATIM
