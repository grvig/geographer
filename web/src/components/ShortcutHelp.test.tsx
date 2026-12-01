import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ShortcutHelp from "./ShortcutHelp";

describe("ShortcutHelp", () => {
  it("opens with ? or the button and closes with Escape", () => {
    render(<ShortcutHelp shortcuts={[["N", "Jump to a new spot"]]} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByRole("dialog")).toHaveTextContent("NJump to a new spot");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keyboard shortcuts" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
