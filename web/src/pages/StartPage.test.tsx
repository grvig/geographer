import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderRoute } from "../test/renderRoute";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubCountries(analysed_count: number) {
  const list = {
    schema_version: 1,
    countries: [
      { code: "FR", name: "France", image_count: 500, analysed_count },
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(list)),
  );
}

describe("StartPage", () => {
  it("drops you into an analysed country", async () => {
    stubCountries(81);
    await renderRoute("/");
    // The explorer then asks for France's start points.
    await vi.waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining("index/FR.json"),
      ),
    );
  });

  it("points to the clue library while nothing is analysed", async () => {
    stubCountries(0);
    await renderRoute("/");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No country has been analysed yet",
    );
    expect(screen.getByRole("link", { name: "clue library" })).toHaveAttribute(
      "href",
      "/clues",
    );
  });
});
