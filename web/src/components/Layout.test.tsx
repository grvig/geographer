import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubClues } from "../test/clueFixtures";
import { renderRoute } from "../test/renderRoute";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Layout", () => {
  it("links to both sections and marks the current one", async () => {
    stubClues([]);
    await renderRoute("/clues");
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav).toContainElement(screen.getByRole("link", { name: "Explore" }));
    expect(screen.getByRole("link", { name: "Test" })).toHaveAttribute(
      "href",
      "/test",
    );
    expect(screen.getByRole("link", { name: "Clues" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Explore" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("lets keyboard users skip straight to the page", async () => {
    stubClues([]);
    await renderRoute("/clues");
    expect(
      screen.getByRole("link", { name: "Skip to content" }),
    ).toHaveAttribute("href", "#main");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
  });
});
