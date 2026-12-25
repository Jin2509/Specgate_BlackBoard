"""Recovers the Markdown source of a passage selected on screen, so a quote card keeps lists, tables and code."""

import re

_LINE_MARK = re.compile(r"[ \t]*(?:#{1,6}[ \t]+|>[ \t]?|[-*+][ \t]+(?:\[[ xX]\][ \t]+)?|\d+[.)][ \t]+)")
_TABLE_RULE = re.compile(r"[ \t]*\|?[ \t]*:?-{2,}:?[ \t]*(?:\|[ \t]*:?-{2,}:?[ \t]*)*\|?[ \t]*")
_FENCE = re.compile(r"[ \t]*(`{3,}|~{3,})")
_LINK = re.compile(r"!?\[([^\]\n]*)\]\(([^)\n]*)\)")
_INLINE_MARKS = set("*_`~|")
# Paired inline markers that render wrongly when a cut keeps only one side of the pair.
_PAIRED_MARKS = ("**", "__", "~~", "`")


def _hidden_link_parts(source: str) -> set[int]:
    """Positions of "[", "](url)" and "!" of links and images: a reader sees only the link text."""
    hidden: set[int] = set()
    for match in _LINK.finditer(source):
        text_start, text_end = match.span(1)
        hidden.update(range(match.start(), text_start))
        hidden.update(range(text_end, match.end()))
    return hidden


def _visible_chars(source: str) -> list[tuple[str, int]]:
    """Every character a reader sees once the Markdown is rendered, whitespace left out, with its source position."""
    hidden = _hidden_link_parts(source)
    visible: list[tuple[str, int]] = []
    position = 0
    for line in source.splitlines(keepends=True):
        if _FENCE.match(line) or _TABLE_RULE.fullmatch(line.rstrip("\r\n")):
            position += len(line)
            continue
        marker = _LINE_MARK.match(line)
        for index in range(marker.end() if marker else 0, len(line)):
            char = line[index]
            if char.isspace() or char in _INLINE_MARKS or position + index in hidden:
                continue
            visible.append((char, position + index))
        position += len(line)
    return visible


def _has_visible_text(fragment: str) -> bool:
    marker = _LINE_MARK.match(fragment)
    rest = fragment[marker.end() :] if marker else fragment
    return any(not char.isspace() and char not in _INLINE_MARKS for char in rest)


def _opening_fence(before: str) -> str | None:
    """The fence line that opens the code block the excerpt starts in, if it starts inside one."""
    opening: str | None = None
    for line in before.splitlines():
        if _FENCE.match(line):
            opening = None if opening else line.strip()
    return opening


def _balance_marks(excerpt: str) -> str:
    for mark in _PAIRED_MARKS:
        if excerpt.count(mark) % 2:
            excerpt = excerpt.replace(mark, "")
    return excerpt


def _needle(passage: str) -> str:
    return "".join(char for char in passage if not char.isspace() and char not in _INLINE_MARKS)


def is_rendered_text(passage: str, source: str) -> bool:
    """True when the passage is one unbroken piece of what a reader sees once `source` is rendered."""
    needle = _needle(passage)
    return bool(needle) and needle in "".join(char for char, _ in _visible_chars(source))


def to_markdown_excerpt(source: str | None, passage: str) -> str | None:
    """The part of `source` the passage was selected from, Markdown kept; None when the passage is not found word for
    word (it was edited) so the card falls back to plain text."""
    if not source:
        return None
    needle = _needle(passage)
    visible = _visible_chars(source)
    found = "".join(char for char, _ in visible).find(needle) if needle else -1
    if found < 0:
        return None
    start = visible[found][1]
    end = visible[found + len(needle) - 1][1] + 1
    # A cut at a line edge keeps the line's own markup ("- ", "| ", "**") so the line renders as written.
    line_start = source.rfind("\n", 0, start) + 1
    if not _has_visible_text(source[line_start:start]):
        start = line_start
    line_end = source.find("\n", end)
    line_end = len(source) if line_end < 0 else line_end
    if not _has_visible_text(source[end:line_end]):
        end = line_end
    excerpt = source[start:end].strip("\n")
    fence = _opening_fence(source[:start])
    if fence:
        closing = re.match(r"`{3,}|~{3,}", fence)
        return f"{fence}\n{excerpt}\n{closing.group(0) if closing else '```'}"
    return _balance_marks(excerpt)
