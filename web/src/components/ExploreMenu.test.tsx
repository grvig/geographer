import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import ExploreMenu from "./ExploreMenu";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ExploreMenu", () => {
  it("opens to other countries and the other pages", async () => {
    const countries = {
      schema_version: 1,
      countries: [
        { code: "FR", name: "France", image_count: 500, analysed_count: 81 },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(countries)),
    );
    render(
      <MemoryRouter>
        <ExploreMenu />
      </MemoryRouter>,
    );
    const button = screen.getByRole("button", { name: "Menu" });
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByRole("link", { name: "France" })).toHaveAttribute(
      "href",
      "/explore/fr",
    );
    expect(screen.getByRole("link", { name: /Test yourself/ })).toHaveAttribute(
      "href",
      "/test",
    );
    expect(
      screen.getByRole("link", { name: "Today's daily test" }),
    ).toHaveAttribute("href", "/test?daily");
    expect(screen.getByRole("link", { name: "Clue library" })).toHaveAttribute(
      "href",
      "/clues",
    );
  });
});
