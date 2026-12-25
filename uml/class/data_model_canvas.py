# Draws entity boxes and orthogonal connectors as SVG, and reports overlaps in the layout.
from dataclasses import dataclass, field
from html import escape

from PIL import ImageFont

FONT_DIR = "/System/Library/Fonts/Supplemental/"
FONT_FILES = {"regular": "Times New Roman.ttf", "bold": "Times New Roman Bold.ttf", "italic": "Times New Roman Italic.ttf"}
TEXT_SIZE, SMALL_SIZE, NAME_SIZE, TITLE_SIZE, LINE_HEIGHT, PADDING = 15, 13, 17, 22, 18, 10


def text_width(text: str, size: int, style: str = "regular") -> float:
    """Return the width of a text run in drawing units."""
    return ImageFont.truetype(FONT_DIR + FONT_FILES[style], size).getlength(text)


@dataclass
class Rect:
    name: str
    x: float
    y: float
    width: float
    height: float

    def top(self, x: float) -> tuple[float, float]:
        return (x, self.y)

    def bottom(self, x: float) -> tuple[float, float]:
        return (x, self.y + self.height)

    def left(self, y: float) -> tuple[float, float]:
        return (self.x, y)

    def right(self, y: float) -> tuple[float, float]:
        return (self.x + self.width, y)

    def overlaps(self, other: "Rect", margin: float = 1) -> bool:
        return (self.x + margin < other.x + other.width and other.x + margin < self.x + self.width
                and self.y + margin < other.y + other.height and other.y + margin < self.y + self.height)


@dataclass
class Canvas:
    width: int
    height: int
    title: str
    shapes: list[str] = field(default_factory=list)
    lines: list[str] = field(default_factory=list)
    overlays: list[str] = field(default_factory=list)
    boxes: list[Rect] = field(default_factory=list)
    labels: list[Rect] = field(default_factory=list)
    segments: list[tuple[str, tuple[float, float], tuple[float, float]]] = field(default_factory=list)
    paths: list[tuple[list[tuple[float, float]], bool]] = field(default_factory=list)
    titles: list[Rect] = field(default_factory=list)

    def _text(self, layer: list[str], x: float, y: float, text: str, size: int = TEXT_SIZE,
              style: str = "regular", anchor: str = "start") -> None:
        extra = {"bold": ' font-weight="bold"', "italic": ' font-style="italic"'}.get(style, "")
        layer.append(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}"{extra}>{escape(text)}</text>')

    def entity(self, name: str, x: float, y: float, table: str | None, attributes: tuple[str, ...] = (),
               unique: str | None = None, width: float = 0) -> Rect:
        rows = [*attributes, *([unique] if unique else [])]
        stereotype = f"«{table}»" if table else ""
        widest = max([text_width(stereotype, SMALL_SIZE, "italic"), text_width(name, NAME_SIZE),
                      *[text_width(row, TEXT_SIZE) for row in rows]])
        width = max(width, widest + 2 * PADDING)
        header = 44 if table else 34
        height = header + (len(attributes) * LINE_HEIGHT + 10 if attributes else 0) + (LINE_HEIGHT + 8 if unique else 0)
        box = Rect(name, x, y, width, height)
        self.boxes.append(box)
        self.shapes.append(f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="5" fill="#fff" stroke="#000" stroke-width="1.8"/>')
        if table:
            self._text(self.shapes, x + width / 2, y + 17, stereotype, SMALL_SIZE, "italic", "middle")
        self._text(self.shapes, x + width / 2, y + header - (9 if table else 12), name, NAME_SIZE, anchor="middle")
        if attributes:
            self._rule(x, y + header, width)
            for index, row in enumerate(attributes):
                self._text(self.shapes, x + PADDING, y + header + 18 + index * LINE_HEIGHT, row)
        if unique:
            self._rule(x, y + height - LINE_HEIGHT - 8, width)
            self._text(self.shapes, x + PADDING, y + height - 9, unique)
        return box

    def _rule(self, x: float, y: float, width: float) -> None:
        self.shapes.append(f'<path d="M{x},{y} h{width}" stroke="#000" stroke-width="1.5" fill="none"/>')

    def note(self, x: float, y: float, rows: tuple[str, ...], anchor: tuple[tuple[float, float], tuple[float, float]] | None = None,
             name: str = "note") -> Rect:
        width = max(text_width(row, TEXT_SIZE) for row in rows) + 2 * PADDING + 8
        height = len(rows) * LINE_HEIGHT + 12
        box = Rect(name, x, y, width, height)
        self.boxes.append(box)
        self.shapes.append(f'<path d="M{x},{y} h{width - 12} l12,12 v{height - 12} h{-width} z M{x + width - 12},{y} v12 h12" '
                           'fill="#fff" stroke="#000" stroke-width="1.5"/>')
        for index, row in enumerate(rows):
            self._text(self.shapes, x + PADDING, y + 20 + index * LINE_HEIGHT, row)
        if anchor:
            (x1, y1), (x2, y2) = anchor
            self.lines.append(f'<path d="M{x1},{y1} L{x2},{y2}" stroke="#000" stroke-width="1.4" stroke-dasharray="3,3" fill="none"/>')
        return box

    def legend(self, x: float, y: float, rows: tuple[str, ...]) -> None:
        width = max(text_width(row, TEXT_SIZE) for row in rows) + 2 * PADDING
        height = len(rows) * LINE_HEIGHT + 12
        self.boxes.append(Rect("legend", x, y, width, height))
        self.shapes.append(f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="5" fill="#f4f4f4" stroke="#000" stroke-width="0.8"/>')
        for index, row in enumerate(rows):
            self._text(self.shapes, x + PADDING, y + 20 + index * LINE_HEIGHT, row)

    def package(self, x: float, y: float, width: float, height: float, title: str, title_offset: float = 14) -> None:
        self.shapes.insert(0, f'<rect x="{x}" y="{y}" width="{width}" height="{height}" rx="8" fill="none" stroke="#000" stroke-width="2"/>')
        self._text(self.shapes, x + title_offset, y + 24, title, NAME_SIZE, "bold")
        self.titles.append(Rect(title, x + title_offset, y + 10, text_width(title, NAME_SIZE, "bold"), 18))

    def link(self, points: list[tuple[float, float]], *, dashed: bool = False, end: str = "arrow", label: str = "",
             segment: int = 0, at: float = 0.5, mults: tuple[str, str] = ("", "")) -> None:
        """Join a key holder (first point) to the table it references (last point).

        Args:
            end: "arrow" for a reference, "diamond" for ownership, "none" when the link shares another link's end.
            segment: index of the segment that carries the label.
            at: position of the label along that segment, from 0 to 1.
        """
        self.paths.append((points, dashed))
        for start, stop in zip(points, points[1:]):
            self.segments.append((f"{label or 'link'} {points[0]}->{points[-1]}", start, stop))
        if end != "none":
            self._head(points[-2], points[-1], end)
        if mults[0]:
            self._multiplicity(points[0], points[1], mults[0], 8)
        if mults[1]:
            self._multiplicity(points[-1], points[-2], mults[1], 20 if end == "diamond" else 14)
        if label:
            (x1, y1), (x2, y2) = points[segment], points[segment + 1]
            x, y = x1 + (x2 - x1) * at, y1 + (y2 - y1) * at
            width = text_width(label, TEXT_SIZE) + 8
            self.labels.append(Rect(label, x - width / 2, y - 9, width, 18))
            self.overlays.append(f'<rect x="{x - width / 2}" y="{y - 9}" width="{width}" height="18" fill="#fff"/>')
            self._text(self.overlays, x, y + 5, label, anchor="middle")

    def _head(self, before: tuple[float, float], tip: tuple[float, float], kind: str) -> None:
        (x1, y1), (x2, y2) = before, tip
        length = abs(x2 - x1) + abs(y2 - y1)
        ux, uy = (x2 - x1) / length, (y2 - y1) / length
        px, py = -uy, ux
        if kind == "diamond":
            corners = [(x2, y2), (x2 - 9 * ux + 6 * px, y2 - 9 * uy + 6 * py), (x2 - 18 * ux, y2 - 18 * uy),
                       (x2 - 9 * ux - 6 * px, y2 - 9 * uy - 6 * py)]
        else:
            corners = [(x2, y2), (x2 - 13 * ux + 6 * px, y2 - 13 * uy + 6 * py), (x2 - 13 * ux - 6 * px, y2 - 13 * uy - 6 * py)]
        points = " ".join(f"{x},{y}" for x, y in corners)
        self.overlays.append(f'<polygon points="{points}" fill="#000"/>')

    def _multiplicity(self, end: tuple[float, float], toward: tuple[float, float], text: str, gap: float) -> None:
        (x1, y1), (x2, y2) = end, toward
        width = text_width(text, TEXT_SIZE)
        if y1 == y2:
            x = x1 + gap if x2 > x1 else x1 - gap - width
            box = Rect(text, x, y1 - 21, width, 15)
        else:
            y = y1 + gap if y2 > y1 else y1 - gap - 15
            box = Rect(text, x1 + 8, y, width, 15)
        self.labels.append(box)
        self._text(self.overlays, box.x, box.y + 12, text)

    def _path(self, points: list[tuple[float, float]], dashed: bool, radius: float = 6) -> str:
        """Draw one link, hopping over vertical segments it crosses so that a crossing never reads as a join."""
        commands = [f"M{points[0][0]},{points[0][1]}"]
        for (x1, y1), (x2, y2) in zip(points, points[1:]):
            if y1 == y2:
                crossed = sorted({x for _, (x, top), (other, bottom) in self.segments
                                  if x == other and min(x1, x2) < x < max(x1, x2) and min(top, bottom) < y1 < max(top, bottom)},
                                 reverse=x2 < x1)
                step = radius if x2 > x1 else -radius
                for x in crossed:
                    commands.append(f"L{x - step},{y1} A{radius},{radius} 0 0 {1 if x2 > x1 else 0} {x + step},{y1}")
            commands.append(f"L{x2},{y2}")
        dash = ' stroke-dasharray="10,6"' if dashed else ""
        return f'<path d="{" ".join(commands)}" fill="none" stroke="#000" stroke-width="2.4"{dash}/>'

    def problems(self) -> list[str]:
        found = []
        page = Rect("page", 0, 0, self.width, self.height)
        for index, box in enumerate(self.boxes):
            if box.x < 0 or box.y < 34 or box.x + box.width > page.width or box.y + box.height > page.height:
                found.append(f"{box.name} leaves the page: {box}")
            found += [f"box {box.name} overlaps box {other.name}" for other in self.boxes[index + 1:] if box.overlaps(other)]
        for index, label in enumerate(self.labels):
            found += [f"label {label.name!r} at {label.x:.0f},{label.y:.0f} overlaps box {box.name}" for box in self.boxes if label.overlaps(box)]
            found += [f"label {label.name!r} overlaps label {other.name!r} at {label.x:.0f},{label.y:.0f}"
                      for other in self.labels[index + 1:] if label.overlaps(other)]
        for name, (x1, y1), (x2, y2) in self.segments:
            if x1 != x2 and y1 != y2:
                found.append(f"{name} is not orthogonal: {(x1, y1)} {(x2, y2)}")
            run = Rect(name, min(x1, x2), min(y1, y2), abs(x2 - x1) or 0.1, abs(y2 - y1) or 0.1)
            found += [f"{name} crosses the title {title.name!r}" for title in self.titles if run.overlaps(title, 0)]
            for box in self.boxes:
                inner = Rect(box.name, box.x + 1, box.y + 1, box.width - 2, box.height - 2)
                if run.overlaps(inner, 0):
                    found.append(f"{name} runs through {box.name}")
        return found

    def to_svg(self, scale: int = 3) -> str:
        body: list[str] = []
        self._text(body, self.width / 2, 28, self.title, TITLE_SIZE, "bold", "middle")
        links = [self._path(points, dashed) for points, dashed in self.paths]
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.width * scale}" height="{self.height * scale}" '
                f'viewBox="0 0 {self.width} {self.height}" font-family="Times New Roman">'
                f'<rect width="100%" height="100%" fill="#fff"/>{"".join(body + links + self.lines + self.shapes + self.overlays)}</svg>')
