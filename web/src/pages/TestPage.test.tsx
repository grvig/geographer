import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearClueCache } from "../data/loadClues";
import { clearShardCache } from "../data/loadShard";
import { clearSightingsCache } from "../data/loadSightings";
import { todayUtc } from "../lib/seededRandom";
import { categories, testClue } from "../test/clueFixtures";
import { renderRoute } from "../test/renderRoute";
import type { ViewerImage } from "../viewer/MapillaryViewer";

// The test only needs to know which photo the viewer shows and to report
// positions, so the real viewer stays out of it.
const viewer: {
  imageId?: string;
  report?: (image: ViewerImage) => void;
  hover?: (hit: { detectionId: string; x: number; y: number } | null) => void;
} = {};
vi.mock("../viewer/MapillaryViewer", () => ({
  default: (props: {
    imageId: string;
    onImageChange: (image: ViewerImage) => void;
    onHover?: (
      hit: { detectionId: string; x: number; y: number } | null,
    ) => void;
  }) => {
    viewer.imageId = props.imageId;
    viewer.report = props.onImageChange;
    viewer.hover = props.onHover;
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
  analysed: ["13", "14"],
  with_clues: ["14"],
};

// Every photo in the test country sits in one analysed sequence with a
// matched bollard in it.
const shard = {
  schema_version: 1,
  sequence: "s",
  images: france.images.map((id) => ({
    id,
    lat: 47,
    lon: 4,
    country: "FR",
    admin1: null,
    is_pano: false,
    detections: [
      {
        id: "d1",
        category: "bollard",
        source: "owl",
        shape: { type: "rect", coords: [0.1, 0.1, 0.2, 0.3] },
        clue: "fr-bollard",
        confidence: 0.9,
        consistent: true,
        verified: false,
      },
    ],
  })),
};

beforeEach(() => {
  clearClueCache();
  clearShardCache();
  clearSightingsCache();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("countries.json")) {
        return Response.json(countries);
      }
      if (url.includes("/images/")) {
        return Response.json(shard);
      }
      if (url.endsWith("sightings.json")) {
        const examples = [
          { country: "FR", image: "13" },
          { country: "FR", image: "15" },
        ];
        return Response.json({
          schema_version: 1,
          clues: { "fr-bollard": { count: 2, examples } },
        });
      }
      if (url.endsWith("clues.json")) {
        return Response.json({
          schema_version: 1,
          categories,
          clues: [testClue("fr-bollard", { title: "White bollard" })],
        });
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
    expect(screen.getByRole("status")).toHaveTextContent("This was France.");
    expect(screen.getByText(/Round 1 of 5 · 5,000 points/)).toBeInTheDocument();
  });

  it("reveals the clues in the photo once guessed", async () => {
    await renderRoute("/test");
    await screen.findByRole("button", { name: "Click the map to guess" });
    act(() => viewer.report?.(photo(viewer.imageId!, 47, 4)));
    expect(
      screen.queryByRole("heading", { name: "Clues in this photo" }),
    ).not.toBeInTheDocument();
    act(() => map.pin?.({ lat: 40, lon: 0 }));
    fireEvent.click(screen.getByRole("button", { name: "Guess" }));
    expect(
      await screen.findByRole("link", { name: "White bollard" }),
    ).toHaveAttribute("href", "/clues/fr-bollard");
    expect(
      screen.getByRole("link", { name: "View on Mapillary" }),
    ).toBeInTheDocument();
  });

  it("moves on to the next round with a fresh map", async () => {
    await renderRoute("/test");
    await screen.findByRole("button", { name: "Click the map to guess" });
    const first = viewer.imageId;
    act(() => viewer.report?.(photo(first!, 47, 4)));
    act(() => map.pin?.({ lat: 47, lon: 4 }));
    fireEvent.click(screen.getByRole("button", { name: "Guess" }));
    fireEvent.click(screen.getByRole("button", { name: "Next round" }));
    expect(screen.getByText(/Round 2 of 5 · 5,000 points/)).toBeInTheDocument();
    expect(viewer.imageId).not.toBe(first);
    expect(
      screen.getByRole("button", { name: "Click the map to guess" }),
    ).toBeDisabled();
  });

  it("guesses with Space and moves on with Enter", async () => {
    await renderRoute("/test");
    await screen.findByRole("button", { name: "Click the map to guess" });
    act(() => viewer.report?.(photo(viewer.imageId!, 47, 4)));
    act(() => map.pin?.({ lat: 47, lon: 4 }));
    fireEvent.keyDown(window, { key: " " });
    expect(screen.getByRole("status")).toHaveTextContent("5,000 points");
    fireEvent.keyDown(window, { key: "Enter" });
    expect(screen.getByText(/Round 2 of 5/)).toBeInTheDocument();
  });

  it("plays all five rounds through to the score and back again", async () => {
    localStorage.clear();
    await renderRoute("/test");
    await screen.findByRole("button", { name: "Click the map to guess" });
    // Spot on in round one, then as far off as possible after.
    for (let round = 1; round <= 5; round++) {
      act(() => viewer.report?.(photo(viewer.imageId!, 47, 4)));
      let guess = { lat: 47, lon: 4 };
      if (round > 1) {
        // The far side of the earth: no points at all.
        guess = { lat: -47, lon: -176 };
      }
      act(() => map.pin?.(guess));
      fireEvent.click(screen.getByRole("button", { name: "Guess" }));
      let next = "Next round";
      if (round === 5) {
        next = "See your score";
      }
      fireEvent.click(screen.getByRole("button", { name: next }));
    }
    expect(
      screen.getByRole("heading", { level: 1, name: /5,000 of 25,000 points/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(6);
    const saved = JSON.parse(
      localStorage.getItem("geographer.test-history.v1") ?? "[]",
    );
    expect(saved.at(-1).total).toBe(5000);
    fireEvent.click(screen.getByRole("button", { name: "Play again" }));
    expect(screen.getByText(/Round 1 of 5 · 0 points/)).toBeInTheDocument();
  });

  it("keeps the map open once a pin is down, until asked to shrink", async () => {
    await renderRoute("/test");
    await screen.findByRole("button", { name: "Click the map to guess" });
    expect(
      screen.queryByRole("button", { name: "Smaller" }),
    ).not.toBeInTheDocument();
    act(() => map.pin?.({ lat: 47, lon: 4 }));
    // The corner box, not the full-size map drawn inside it.
    const region = screen.getByText("guess map").closest(".bottom-3");
    expect(region).toHaveClass("h-[28rem]");
    fireEvent.click(screen.getByRole("button", { name: "Smaller" }));
    expect(region).toHaveClass("h-52");
  });

  it("offers a button to enlarge the map where there is no hover", async () => {
    await renderRoute("/test");
    await screen.findByRole("button", { name: "Click the map to guess" });
    const region = screen.getByText("guess map").closest(".bottom-3");
    fireEvent.click(screen.getByRole("button", { name: "Bigger" }));
    expect(region).toHaveClass("h-[28rem]");
    expect(screen.getByRole("button", { name: "Smaller" })).toBeInTheDocument();
  });

  it("keeps to analysed photos when asked", async () => {
    await renderRoute("/test?places=analysed");
    await screen.findByRole("button", { name: "Click the map to guess" });
    expect(viewer.imageId).toBe("14");
    // Only one analysed photo has a clue here, so the test has a single round.
    expect(screen.getByText(/Round 1 of 1/)).toBeInTheDocument();
  });

  it("shows the clue card over a revealed outline", async () => {
    await renderRoute("/test");
    await screen.findByRole("button", { name: "Click the map to guess" });
    act(() => viewer.report?.(photo(viewer.imageId!, 47, 4)));
    act(() => map.pin?.({ lat: 47, lon: 4 }));
    fireEvent.click(screen.getByRole("button", { name: "Guess" }));
    await screen.findByRole("link", { name: "White bollard" });
    act(() => viewer.hover?.({ detectionId: "d1", x: 20, y: 20 }));
    expect(screen.getByRole("article")).toHaveTextContent("White bollard");
  });

  it("gives the same daily places on every load", async () => {
    await renderRoute("/test?daily");
    expect(
      await screen.findByText(/Daily test · Round 1 of 5/),
    ).toBeInTheDocument();
    const first = viewer.imageId;
    cleanup();
    await renderRoute("/test?daily");
    await screen.findByText(/Daily test · Round 1 of 5/);
    expect(viewer.imageId).toBe(first);
  });

  it("shows today's score instead of replaying the daily test", async () => {
    const played = [{ at: "x", total: 12000, rounds: [], daily: todayUtc() }];
    localStorage.setItem("geographer.test-history.v1", JSON.stringify(played));
    await renderRoute("/test?daily");
    expect(
      await screen.findByRole("heading", {
        name: "You've played today's test",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/12,000 points/)).toBeInTheDocument();
  });

  it("practises a clue on the places where it was found", async () => {
    await renderRoute("/test?clue=fr-bollard");
    expect(
      await screen.findByText(/Clue practice · Round 1 of 2/),
    ).toBeInTheDocument();
    expect(["13", "15"]).toContain(viewer.imageId);
  });
});
