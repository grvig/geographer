import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubClues, testClue } from "../test/clueFixtures";
import { renderRoute } from "../test/renderRoute";

afterEach(() => {
  vi.unstubAllGlobals();
});

export const libraryClues = [
  testClue("fr-bollard", { title: "White bollard" }),
  testClue("fr-marker", {
    title: "Yellow-top marker",
    category: "kilometre-marker",
    regions: [{ country: "FR", strength: "typical" }],
  }),
  testClue("in-milestone", {
    title: "Indian milestone",
    category: "kilometre-marker",
    regions: [{ country: "IN", admin1: "Karnataka", strength: "typical" }],
  }),
];

describe("LibraryPage", () => {
  it("lists every clue under its category, linking to its page", async () => {
    stubClues(libraryClues);
    renderRoute("/clues");
    const markers = await screen.findByRole("heading", {
      name: "Kilometre marker",
    });
    const section = within(markers.closest("section")!);
    expect(section.getAllByRole("link")).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: /Indian milestone/ }),
    ).toHaveAttribute("href", "/clues/in-milestone");
    expect(
      screen.getByRole("link", { name: /Indian milestone/ }),
    ).toHaveTextContent("India");
  });
});
