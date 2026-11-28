import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearClueCache } from "../data/loadClues";
import { stubClues, testClue } from "../test/clueFixtures";
import { renderRoute } from "../test/renderRoute";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CluePage", () => {
  it("shows what the clue looks like and where it points", async () => {
    stubClues([
      testClue("fr-bollard", {
        title: "White bollard",
        signifies: "Common on French country roads.",
        regions: [{ country: "FR", admin1: "Bourgogne", strength: "typical" }],
      }),
    ]);
    renderRoute("/clues/fr-bollard");
    expect(
      await screen.findByRole("heading", { name: "White bollard" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Bollard")).toBeInTheDocument();
    expect(
      screen.getByText("Typical of Bourgogne, France"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Common on French country roads."),
    ).toBeInTheDocument();
    expect(screen.getByText("white post")).toBeInTheDocument();
    expect(screen.getByText(/Draft/)).toBeInTheDocument();
  });

  it("says so when the library can't be loaded", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline");
      }),
    );
    clearClueCache();
    renderRoute("/clues/fr-bollard");
    expect(await screen.findByRole("alert")).toHaveTextContent("didn't load");
  });
});
