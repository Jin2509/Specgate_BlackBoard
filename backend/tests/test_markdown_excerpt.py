"""Checks that a passage selected on screen gets its Markdown back for the quote card in the channel."""

import pytest

from app.ws.markdown_excerpt import to_markdown_excerpt
from app.ws.service import same_words

ANSWER = """## Ba hướng

Mình đề xuất **Z3** cho bước kiểm tra.

- Z3: nhanh, *dễ* tích hợp
- Coq: chặt nhưng chậm
- Lean: cộng đồng mới

| Công cụ | Tốc độ |
| --- | --- |
| Z3 | nhanh |
| Coq | chậm |

```python
def check(x):
    return x * 2
```

Xem thêm [tài liệu Z3](https://example.com/z3)."""


def test_should_keep_list_markers_when_selection_covers_list_items():
    passage = "Z3: nhanh, dễ tích hợp Coq: chặt nhưng chậm"
    assert to_markdown_excerpt(ANSWER, passage) == "- Z3: nhanh, *dễ* tích hợp\n- Coq: chặt nhưng chậm"


def test_should_keep_the_table_with_its_header_rule():
    passage = "Công cụ Tốc độ Z3 nhanh Coq chậm"
    assert to_markdown_excerpt(ANSWER, passage) == "| Công cụ | Tốc độ |\n| --- | --- |\n| Z3 | nhanh |\n| Coq | chậm |"


def test_should_wrap_code_in_its_fence_when_selected_inside_a_code_block():
    passage = "def check(x): return x * 2"
    assert to_markdown_excerpt(ANSWER, passage) == "```python\ndef check(x):\n    return x * 2\n```"


def test_should_keep_bold_when_the_whole_line_is_selected():
    passage = "Mình đề xuất Z3 cho bước kiểm tra."
    assert to_markdown_excerpt(ANSWER, passage) == "Mình đề xuất **Z3** cho bước kiểm tra."


def test_should_drop_a_marker_left_without_its_pair_after_a_cut():
    assert to_markdown_excerpt("Chọn **Z3 nhanh** nhé", "Z3 nha") == "Z3 nha"


def test_should_keep_a_link_selected_by_its_text():
    assert to_markdown_excerpt(ANSWER, "Xem thêm tài liệu Z3.") == "Xem thêm [tài liệu Z3](https://example.com/z3)."


def test_should_return_none_when_the_passage_was_edited():
    assert to_markdown_excerpt(ANSWER, "Mình đề xuất Lean cho bước kiểm tra.") is None


@pytest.mark.parametrize(
    "passage",
    [
        "Xem thêm tài liệu Z3.",
        "Coq chậm def check(x): return x * 2",
        "Trước link sau",
    ],
)
def test_should_accept_a_highlight_selected_on_rendered_markdown(passage):
    source = ANSWER + "\n\nTrước [link](https://example.com) sau"
    assert same_words(passage, source)


def test_should_reject_a_highlight_with_changed_words():
    assert not same_words("Xem thêm tài liệu Coq.", ANSWER)
