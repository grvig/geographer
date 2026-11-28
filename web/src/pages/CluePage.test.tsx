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
    expect(screen.getByText("No reference photo yet.")).toBeInTheDocument();
  });

  it("shows every reference photo with its credit", async () => {
    const reference = (n: number) => ({
      file: `fr-bollard/0${n}.jpg`,
      mapillary_image_id: `${n}00`,
      creator: `walker${n}`,
      captured_at: "2020-10-23",
    });
    stubClues([
      testClue("fr-bollard", {
        title: "White bollard",
        references: [reference(1), reference(2)],
      }),
    ]);
    renderRoute("/clues/fr-bollard");
    const second = await screen.findByRole("img", {
      name: "White bollard, example 2",
    });
    expect(second.getAttribute("src")).toMatch(/refs\/fr-bollard\/02\.jpg$/);
    expect(screen.getByText(/walker1/)).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "View on Mapillary" }),
    ).toHaveLength(2);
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
