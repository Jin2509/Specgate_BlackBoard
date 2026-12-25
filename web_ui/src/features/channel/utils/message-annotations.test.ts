// Tests how mentions, commands and highlighted passages are wrapped inside a rendered message tree.
import { describe, expect, it } from "vitest";

import { rehypeMessageAnnotations, type MessageToken } from "./message-annotations";

interface Node {
  type: string;
  tagName?: string;
  value?: string;
  children?: Node[];
}

const text = (value: string): Node => ({ type: "text", value });
const element = (tagName: string, ...children: Node[]): Node => ({ type: "element", tagName, children });

function toMarkup(node: Node): string {
  if (node.type === "text") return node.value ?? "";
  const inner = (node.children ?? []).map(toMarkup).join("");
  return node.tagName ? `<${node.tagName}>${inner}</${node.tagName}>` : inner;
}

function annotate(children: Node[], tokens: MessageToken[] = [], marks: string[] = []): string {
  const tree: Node = { type: "root", children };
  rehypeMessageAnnotations({ tokens, marks })(tree);
  return toMarkup(tree);
}

const mention = { text: "@Lan", className: "mention" };

describe("rehypeMessageAnnotations", () => {
  it("should wrap a mention that stands as its own word", () => {
    expect(annotate([element("p", text("Hi @Lan, and @Lanh"))], [mention])).toBe("<p>Hi <span>@Lan</span>, and @Lanh</p>");
  });

  it("should leave a mention inside code untouched", () => {
    expect(annotate([element("code", text("@Lan"))], [mention])).toBe("<code>@Lan</code>");
  });

  it("should mark a passage that runs across bold text", () => {
    const paragraph = element("p", text("this is "), element("strong", text("very")), text(" important today"));
    expect(annotate([paragraph], [], ["is very important"])).toBe(
      "<p>this <mark>is </mark><strong><mark>very</mark></strong><mark> important</mark> today</p>",
    );
  });

  it("should not put an element between list items when a mark covers both", () => {
    const list = element("ul", element("li", text("one")), text("\n"), element("li", text("two")));
    expect(annotate([list], [], ["one two"])).toBe("<ul><li><mark>one</mark></li>\n<li><mark>two</mark></li></ul>");
  });

  it("should find a passage saved with its Markdown symbols", () => {
    expect(annotate([element("strong", text("Mongo"))], [], ["**Mongo**"])).toBe("<strong><mark>Mongo</mark></strong>");
  });
});
