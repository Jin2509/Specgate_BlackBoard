// Selects a passage inside an element and fires the mouse-up the screens listen to, as a user dragging over text.
import type { Locator } from "@playwright/test";

export async function selectText(container: Locator, passage: string): Promise<void> {
  await container.evaluate((element, wanted) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const start = node.textContent?.indexOf(wanted) ?? -1;
      if (start < 0) continue;
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + wanted.length);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      node.parentElement?.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      return;
    }
    throw new Error(`Passage not found: ${wanted}`);
  }, passage);
}

/** Select from a passage in one element to a passage in another, across everything in between. */
export async function selectAcross(from: Locator, to: Locator, startPassage: string, endPassage: string): Promise<void> {
  const endHandle = await to.elementHandle();
  await from.evaluate(
    (startElement, { endElement, startText, endText }) => {
      const findNode = (root: Element, wanted: string) => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const index = node.textContent?.indexOf(wanted) ?? -1;
          if (index >= 0) return { node, index };
        }
        throw new Error(`Passage not found: ${wanted}`);
      };
      const start = findNode(startElement, startText);
      const end = findNode(endElement as Element, endText);
      const range = document.createRange();
      range.setStart(start.node, start.index);
      range.setEnd(end.node, end.index + endText.length);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      end.node.parentElement?.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    },
    { endElement: endHandle, startText: startPassage, endText: endPassage },
  );
}
