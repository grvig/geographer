import { screen, waitFor } from "@testing-library/react";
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
    await renderRoute("/clues/fr-bollard");
    expect(
      await screen.findByRole("heading", { name: "White bollard" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Bollard")).toBeInTheDocument();
    await waitFor(() =>
      expect(document.title).toBe("White bollard · Geographer"),
    );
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
    await renderRoute("/clues/fr-bollard");
    const second = await screen.findByRole("img", {
      name: "White bollard, example 2",
    });
    expect(second.getAttribute("src")).toMatch(/refs\/fr-bollard\/02\.jpg$/);
    expect(screen.getByText(/walker1/)).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "View on Mapillary" }),
    ).toHaveLength(2);
  });

  it("compares the clue with its look-alikes", async () => {
    stubClues([
      testClue("fr-marker", {
        title: "French marker",
        lookalikes: ["in-milestone"],
        tell_apart: "Read the top.",
      }),
      testClue("in-milestone", {
        title: "Indian milestone",
        regions: [{ country: "IN", strength: "typical" }],
      }),
    ]);
    await renderRoute("/clues/fr-marker");
    expect(
      await screen.findByRole("heading", { name: "Easily confused with" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Read the top.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Indian milestone" }),
    ).toHaveAttribute("href", "/clues/in-milestone");
    expect(screen.getByText("Typical of India")).toBeInTheDocument();
  });

  it("links to its sources", async () => {
    const source = { title: "Plonk It: France", url: "https://example.org/fr" };
    stubClues([testClue("fr-bollard", { sources: [source] })]);
    await renderRoute("/clues/fr-bollard");
    expect(
      await screen.findByRole("link", { name: "Plonk It: France" }),
    ).toHaveAttribute("href", "https://example.org/fr");
  });

  it("links to real places where the clue was found", async () => {
    stubClues([testClue("fr-bollard")], {
      "fr-bollard": {
        count: 9,
        examples: [{ country: "FR", image: "214469236905788" }],
      },
    });
    await renderRoute("/clues/fr-bollard");
    expect(
      await screen.findByText(/Found in 9 analysed photos/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Spot 1, France" }),
    ).toHaveAttribute("href", "/explore/fr?image=214469236905788");
    expect(
      screen.getByRole("link", { name: /Practise spotting it/ }),
    ).toHaveAttribute("href", "/test?clue=fr-bollard");
  });

  it("says when a clue hasn't been found yet", async () => {
    stubClues([testClue("fr-bollard")]);
    await renderRoute("/clues/fr-bollard");
    expect(
      await screen.findByText("Not found in the analysed photos yet."),
    ).toBeInTheDocument();
  });

  it("explains an unknown clue id", async () => {
    stubClues([testClue("fr-bollard")]);
    await renderRoute("/clues/xx-missing");
    expect(
      await screen.findByRole("heading", { name: "Clue not found" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/xx-missing/)).toBeInTheDocument();
  });

  it("says so when the library can't be loaded", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("offline");
      }),
    );
    clearClueCache();
    await renderRoute("/clues/fr-bollard");
    expect(await screen.findByRole("alert")).toHaveTextContent("didn't load");
  });
});
