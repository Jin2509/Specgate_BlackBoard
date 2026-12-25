// Styles mentions, commands and highlighted passages inside the element tree of a rendered Markdown message.

/** A mention or command of the message, exactly as typed, with the classes that draw it. */
export interface MessageToken {
  text: string;
  className: string;
}

interface TreeNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: TreeNode[];
}

interface TextEntry {
  parent: TreeNode;
  node: TreeNode;
  isCode: boolean;
}

interface Span {
  start: number;
  end: number;
  className: string;
}

const MARK_CLASS_NAME = "chalk-mark bg-transparent text-inherit";
/** Spacing and Markdown markup differ between a saved highlight and the rendered words, so both ignore them. */
const IGNORED_CHARACTER = /[\s*_`~|]/;
const TOKEN_BOUNDARY = /[\s@/,.;:!?()[\]]/;

function listTextEntries(parent: TreeNode, isCode = false): TextEntry[] {
  return (parent.children ?? []).flatMap((node) => {
    if (node.type === "text") return [{ parent, node, isCode }];
    return listTextEntries(node, isCode || node.tagName === "code" || node.tagName === "pre");
  });
}

/** For each text entry, which of its characters belong to a highlighted passage, even across bold or list items. */
function toMarkedFlags(entries: TextEntry[], marks: readonly string[]): boolean[][] {
  const flags = entries.map((entry) => new Array<boolean>(entry.node.value!.length).fill(false));
  const positions: Array<[number, number]> = [];
  let visible = "";
  entries.forEach((entry, entryIndex) => {
    const value = entry.node.value!;
    for (let index = 0; index < value.length; index += 1) {
      if (IGNORED_CHARACTER.test(value[index])) continue;
      visible += value[index];
      positions.push([entryIndex, index]);
    }
  });
  for (const mark of marks) {
    const needle = Array.from(mark)
      .filter((character) => !IGNORED_CHARACTER.test(character))
      .join("");
    const start = needle ? visible.indexOf(needle) : -1;
    if (start < 0) continue;
    const [firstEntry, firstIndex] = positions[start];
    const [lastEntry, lastIndex] = positions[start + needle.length - 1];
    for (let entryIndex = firstEntry; entryIndex <= lastEntry; entryIndex += 1) {
      const from = entryIndex === firstEntry ? firstIndex : 0;
      const to = entryIndex === lastEntry ? lastIndex + 1 : flags[entryIndex].length;
      // The line breaks between list items or table cells are not words, and an element there breaks the list.
      if (entries[entryIndex].node.value!.slice(from, to).trim()) flags[entryIndex].fill(true, from, to);
    }
  }
  return flags;
}

function listTokenSpans(value: string, tokens: readonly MessageToken[]): Span[] {
  const spans: Span[] = [];
  for (const token of tokens) {
    for (let start = value.indexOf(token.text); start >= 0; start = value.indexOf(token.text, start + 1)) {
      const end = start + token.text.length;
      const startsWord = start === 0 || /\s/.test(value[start - 1]);
      const endsWord = end === value.length || TOKEN_BOUNDARY.test(value[end]);
      if (startsWord && endsWord) spans.push({ start, end, className: token.className });
    }
  }
  return spans;
}

function toElement(tagName: string, className: string, children: TreeNode[]): TreeNode {
  return { type: "element", tagName, properties: { className: className.split(" ") }, children };
}

/** Cut one text node at every mark and token edge, then wrap each piece. */
function toAnnotatedNodes(value: string, marked: boolean[], spans: Span[]): TreeNode[] {
  const edges = new Set([0, value.length, ...spans.flatMap((span) => [span.start, span.end])]);
  for (let index = 1; index < value.length; index += 1) {
    if (marked[index] !== marked[index - 1]) edges.add(index);
  }
  const sorted = [...edges].sort((first, second) => first - second);
  return sorted.slice(0, -1).map((start, index) => {
    let node: TreeNode = { type: "text", value: value.slice(start, sorted[index + 1]) };
    const span = spans.find((candidate) => candidate.start <= start && start < candidate.end);
    if (span) node = toElement("span", span.className, [node]);
    return marked[start] ? toElement("mark", MARK_CLASS_NAME, [node]) : node;
  });
}

/** Rehype plugin. Mentions and commands stay plain inside code. */
export function rehypeMessageAnnotations({ tokens, marks }: { tokens: MessageToken[]; marks: readonly string[] }) {
  return (tree: TreeNode): void => {
    const entries = listTextEntries(tree);
    const flags = toMarkedFlags(entries, marks);
    entries.forEach((entry, index) => {
      const value = entry.node.value!;
      const spans = entry.isCode ? [] : listTokenSpans(value, tokens);
      if (spans.length === 0 && !flags[index].includes(true)) return;
      const position = entry.parent.children!.indexOf(entry.node);
      entry.parent.children!.splice(position, 1, ...toAnnotatedNodes(value, flags[index], spans));
    });
  };
}
