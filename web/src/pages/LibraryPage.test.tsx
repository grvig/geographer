import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubClues, testClue } from "../test/clueFixtures";
import { renderRoute } from "../test/renderRoute";

afterEach(() => {
  vi.unstubAllGlobals();
});

const libraryClues = [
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
    await renderRoute("/clues");
    const markers = await screen.findByRole("heading", {
      name: "Kilometre marker",
    });
    await waitFor(() => expect(document.title).toBe("Clues · Geographer"));
    const section = within(markers.closest("section")!);
    expect(section.getAllByRole("link")).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: /Indian milestone/ }),
    ).toHaveAttribute("href", "/clues/in-milestone");
    expect(
      screen.getByRole("link", { name: /Indian milestone/ }),
    ).toHaveTextContent("India");
  });

  it("narrows the list by country and category", async () => {
    stubClues(libraryClues);
    await renderRoute("/clues");
    const country = await screen.findByRole("combobox", { name: "Country" });
    fireEvent.change(country, { target: { value: "IN" } });
    expect(screen.queryByText("White bollard")).not.toBeInTheDocument();
    expect(screen.getByText("Indian milestone")).toBeInTheDocument();
    const category = screen.getByRole("combobox", { name: "Category" });
    fireEvent.change(category, { target: { value: "bollard" } });
    expect(
      screen.getByText("No clues match these filters."),
    ).toBeInTheDocument();
  });

  it("finds clues by words in them", async () => {
    stubClues(libraryClues);
    await renderRoute("/clues");
    const search = await screen.findByRole("searchbox", { name: "Search" });
    fireEvent.change(search, { target: { value: "yellow" } });
    expect(screen.getByText("Yellow-top marker")).toBeInTheDocument();
    expect(screen.queryByText("Indian milestone")).not.toBeInTheDocument();
  });

  it("reads its filters from the address", async () => {
    stubClues(libraryClues);
    await renderRoute("/clues?country=IN&query=milestone");
    expect(await screen.findByText("Indian milestone")).toBeInTheDocument();
    expect(screen.queryByText("Yellow-top marker")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Country" })).toHaveValue("IN");
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveValue(
      "milestone",
    );
  });

  it("shows how often each clue was found", async () => {
    stubClues(libraryClues, {
      "fr-bollard": { count: 16, examples: [] },
    });
    await renderRoute("/clues");
    expect(
      await screen.findByText("Seen in 16 analysed photos"),
    ).toBeInTheDocument();
  });
});
