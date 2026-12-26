# Runs the Lab 2 unit cases of passage_status by calling it directly.
import pytest

from app.ws.service import passage_status

SOURCE = "SQLite đủ cho đồ án. Postgres cần khi triển khai. Nên chạy thêm 40 tác vụ."
BOLD_SOURCE = "SQLite đủ cho đồ án. **Postgres** cần khi triển khai. Nên chạy thêm 40 tác vụ."
TWO_LINES = "Ý 1: dùng SQLite\nÝ 2: dùng Postgres"
MIDDLE_SENTENCE = "Postgres cần khi triển khai."


def to_status(edited: bool, partial: bool, cut_start: bool, cut_end: bool) -> dict[str, bool]:
    return {"edited": edited, "partial": partial, "cutStart": cut_start, "cutEnd": cut_end}


VERBATIM = to_status(False, False, False, False)
WHOLE_MIDDLE_SENTENCE = to_status(False, False, True, True)
EDITED = to_status(True, False, False, False)


def check_passage_compared_with_source(source, saved_text, expected):
    assert passage_status(source, source, saved_text) == expected


class TestPassageStatus:
    def test_passage_status_utcid01_accepts_whole_source(self):
        check_passage_compared_with_source(SOURCE, SOURCE, VERBATIM)

    def test_passage_status_utcid02_marks_middle_sentence_as_cut(self):
        check_passage_compared_with_source(SOURCE, MIDDLE_SENTENCE, WHOLE_MIDDLE_SENTENCE)

    def test_passage_status_utcid03_marks_cut_mid_sentence_as_partial(self):
        check_passage_compared_with_source(SOURCE, "Postgres cần khi", to_status(False, True, True, True))

    def test_passage_status_utcid04_ignores_extra_spaces(self):
        check_passage_compared_with_source(SOURCE, "Postgres   cần khi\ntriển khai.", WHOLE_MIDDLE_SENTENCE)

    def test_passage_status_utcid05_ignores_bold_marks(self):
        check_passage_compared_with_source(BOLD_SOURCE, MIDDLE_SENTENCE, WHOLE_MIDDLE_SENTENCE)

    def test_passage_status_utcid06_marks_changed_word_as_edited(self):
        check_passage_compared_with_source(SOURCE, "Postgres cần khi demo.", EDITED)

    def test_passage_status_utcid07_marks_removed_word_as_edited(self):
        check_passage_compared_with_source(SOURCE, "SQLite cho đồ án.", EDITED)

    def test_passage_status_utcid08_accepts_whole_first_line(self):
        check_passage_compared_with_source(TWO_LINES, "Ý 1: dùng SQLite", to_status(False, False, False, True))

    def test_passage_status_utcid09_uses_first_saved_text_without_source(self):
        text = "Đủ dùng cho đồ án."

        assert passage_status(None, text, text) == VERBATIM

    @pytest.mark.xfail(strict=True, reason="BR-11: the full stop of an abbreviation is read as the end of a sentence")
    def test_passage_status_utcid10_marks_cut_after_abbreviation_as_partial(self):
        source = "Nhóm sẽ demo ở TP. Hồ Chí Minh vào thứ Hai."

        assert passage_status(source, source, "Hồ Chí Minh vào thứ Hai.")["partial"] is True
