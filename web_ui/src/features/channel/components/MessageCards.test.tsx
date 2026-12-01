// Tests that quote cards in a channel render the Markdown recovered from the source, and plain text otherwise.
import { render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Card } from "@/types/message";

import { MessageCards } from "./MessageCards";

const quote: Card = {
  kind: "quote",
  highlightId: "h1",
  text: "Z3 fast Coq slow",
  speaker: "Claude of Lan",
  speakerLabel: "Claude of Lan",
  speakerKind: "agent",
  ownerId: "lan",
  ownerName: "Lan",
  model: "claude",
  agentName: "Claude",
  edited: false,
};

describe("MessageCards", () => {
  it("should render a list when the card carries Markdown", () => {
    const view = within(render(<MessageCards cards={[{ ...quote, markdown: "- Z3 fast\n- Coq slow" }]} />).container);
    expect(view.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Z3 fast", "Coq slow"]);
  });

  it("should show the plain text of an older card without Markdown", () => {
    const view = within(render(<MessageCards cards={[quote]} />).container);
    expect(view.queryByRole("listitem")).toBeNull();
    expect(view.getByText("Z3 fast Coq slow")).toBeInTheDocument();
  });
});
