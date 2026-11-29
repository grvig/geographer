import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderRoute } from "../test/renderRoute";

function stubFetch(status: number, body: unknown) {
  const response = new Response(JSON.stringify(body), { status });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HomePage", () => {
  it("lists the analysed countries as links to explore", async () => {
    stubFetch(200, {
      schema_version: 1,
      countries: [
        { code: "IN", name: "India", image_count: 500, analysed_count: 40 },
        { code: "FR", name: "France", image_count: 500, analysed_count: 81 },
        { code: "BR", name: "Brazil", image_count: 500, analysed_count: 0 },
      ],
    });
    await renderRoute("/");
    expect(
      screen.getByRole("heading", { level: 1, name: "Geographer" }),
    ).toBeInTheDocument();
    const india = await screen.findByRole("link", { name: "India" });
    expect(india).toHaveAttribute("href", "/explore/in");
    expect(screen.getByRole("link", { name: "France" })).toBeInTheDocument();
    expect(screen.getByText("81 places analysed")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Brazil" }),
    ).not.toBeInTheDocument();
  });

  it("explains when no country has been analysed yet", async () => {
    stubFetch(200, {
      schema_version: 1,
      countries: [{ code: "US", name: "United States", image_count: 500 }],
    });
    await renderRoute("/");
    expect(
      await screen.findByText("No country has been analysed yet."),
    ).toBeInTheDocument();
  });

  it("says so when the country list fails to load", async () => {
    stubFetch(500, {});
    await renderRoute("/");
    expect(await screen.findByRole("alert")).toHaveTextContent("didn't load");
  });
});
