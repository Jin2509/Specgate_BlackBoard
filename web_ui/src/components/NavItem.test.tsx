// Tests the sidebar link: its count, its red unread badge and its loading bar.
import { render, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { NavItem } from "./NavItem";

describe("NavItem", () => {
  it("should show the number of unread messages", () => {
    const { container } = render(
      <NavItem href="/w/1/c/general" isActive={false} icon={null} dot={{ kind: "unread", count: 4 }}>
        general
      </NavItem>,
    );
    expect(within(container).getByRole("img")).toHaveTextContent("4");
  });

  it("should mark the count with @ when someone mentioned the viewer", () => {
    const { container } = render(
      <NavItem href="/w/1/c/general" isActive={false} icon={null} dot={{ kind: "mention", count: 2 }}>
        general
      </NavItem>,
    );
    expect(within(container).getByRole("img")).toHaveTextContent("@2");
  });

  it("should render no dot when none is given", () => {
    const { container } = render(
      <NavItem href="/w/1/c/general" isActive={false} icon={null}>
        general
      </NavItem>,
    );
    expect(within(container).queryByRole("img")).not.toBeInTheDocument();
  });

  it("should hide a zero count", () => {
    const { container } = render(
      <NavItem href="/w/1/board" isActive={false} icon={null} count={0}>
        board
      </NavItem>,
    );
    expect(within(container).queryByText("0")).not.toBeInTheDocument();
  });

  it("should keep the loading bar hidden while no navigation is pending", () => {
    const { container } = render(
      <NavItem href="/w/1/board" isActive={false} icon={null}>
        board
      </NavItem>,
    );
    const loadingBar = container.querySelector(".link-pending");
    expect(loadingBar).toBeInTheDocument();
    expect(loadingBar).not.toHaveAttribute("data-pending");
  });
});
