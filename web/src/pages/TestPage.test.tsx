import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderRoute } from "../test/renderRoute";
import type { ViewerImage } from "../viewer/MapillaryViewer";

// The test only needs to know which photo the viewer shows and to report
// positions, so the real viewer stays out of it.
const viewer: { imageId?: string; report?: (image: ViewerImage) => void } = {};
vi.mock("../viewer/MapillaryViewer", () => ({
  default: (props: {
    imageId: string;
    onImageChange: (image: ViewerImage) => void;
  }) => {
    viewer.imageId = props.imageId;
    viewer.report = props.onImageChange;
    return <div>photo {props.imageId}</div>;
  },
}));

// The map is MapLibre in the browser; here a button stands in for a click on it.
const map: { pin?: (point: { lat: number; lon: number }) => void } = {};
vi.mock("../components/TestMap", () => ({
  default: (props: {
    onPin?: (point: { lat: number; lon: number }) => void;
  }) => {
    map.pin = props.onPin;
    return <div>guess map</div>;
  },
}));

const countries = {
  schema_version: 1,
  countries: [{ code: "FR", name: "France", image_count: 6 }],
};
const france = {
  schema_version: 1,
  country: "FR",
  name: "France",
  bbox: [-5, 41, 10, 51],
  images: ["11", "12", "13", "14", "15", "16"],
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("countries.json")) {
        return Response.json(countries);
      }
      return Response.json(france);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function photo(id: string, lat: number, lon: number): ViewerImage {
  return { id, sequenceId: "s", lat, lon, creator: "walker", photo: null };
}

describe("TestPage", () => {
  it("starts round one on a photo without highlights or links to it", async () => {
    await renderRoute("/test");
    expect(await screen.findByText(/Round 1 of 5/)).toBeInTheDocument();
    expect(france.images).toContain(viewer.imageId);
    act(() => viewer.report?.(photo(viewer.imageId!, 47, 4)));
    expect(screen.getByText(/walker/)).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "View on Mapillary" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Quit" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("puts the guess map in the corner", async () => {
    await renderRoute("/test");
    expect(await screen.findByText("guess map")).toBeInTheDocument();
    expect(map.pin).toBeDefined();
  });

  it("scores a pin against where the photo was taken", async () => {
    await renderRoute("/test");
    const button = await screen.findByRole("button", {
      name: "Click the map to guess",
    });
    expect(button).toBeDisabled();
    act(() => viewer.report?.(photo(viewer.imageId!, 47.3, 4.2)));
    act(() => map.pin?.({ lat: 47.3, lon: 4.2 }));
    fireEvent.click(screen.getByRole("button", { name: "Guess" }));
    expect(screen.getByRole("status")).toHaveTextContent("5,000 points");
    expect(screen.getByRole("status")).toHaveTextContent("was 0 m from");
    expect(screen.getByText(/Round 1 of 5 · 5,000 points/)).toBeInTheDocument();
  });
});
