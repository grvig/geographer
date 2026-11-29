import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "../test/renderRoute";

describe("AboutPage", () => {
  it("credits the imagery, the map and the photo creators", async () => {
    await renderRoute("/about");
    expect(
      screen.getByRole("heading", { level: 1, name: "About Geographer" }),
    ).toBeInTheDocument();
    const page = within(screen.getByRole("article"));
    expect(page.getByRole("link", { name: "Mapillary" })).toHaveAttribute(
      "href",
      "https://www.mapillary.com",
    );
    expect(
      page.getByRole("link", { name: "OpenStreetMap contributors" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "ATTRIBUTION.md" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/grvig/geographer/blob/main/ATTRIBUTION.md",
    );
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
