import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearClueCache } from "../data/loadClues";
import { clearShardCache } from "../data/loadShard";
import type { Detection } from "../data/shardSchema";
import { renderRoute } from "../test/renderRoute";
import type { Hover, ViewerImage } from "../viewer/MapillaryViewer";

type ViewerProps = {
  imageId: string;
  detections: Detection[];
  onImageChange: (image: ViewerImage) => void;
  onHover: (hit: Hover | null) => void;
  onSelect: (hit: Hover | null) => void;
};

// The fake viewer exposes its props so tests can play the user's pointer.
const viewer = vi.hoisted(() => ({ props: null as ViewerProps | null }));

vi.mock("../viewer/MapillaryViewer", () => ({
  default: (props: ViewerProps) => {
    viewer.props = props;
    return <p>{props.detections.length} outlines</p>;
  },
}));
vi.mock("../components/Minimap", () => ({ default: () => null }));

const detection = (id: string, clue: string | null): Detection => ({
  id,
  category: "bollard",
  source: "manual",
  shape: { type: "rect", coords: [0.1, 0.1, 0.2, 0.3] },
  clue,
  confidence: 0.82,
  alternatives: [],
  consistent: true,
  verified: false,
});

const shard = {
  schema_version: 1,
  sequence: "seq",
  images: [
    {
      id: "500",
      lat: 47.3,
      lon: 4.2,
      country: "FR",
      admin1: "Bourgogne",
      is_pano: false,
      detections: [detection("d1", "fr-bollard"), detection("d2", null)],
      scene: [{ clue: "fr-lines", confidence: 0.9, region: null }],
    },
    {
      id: "501",
      lat: 47.3,
      lon: 4.2,
      country: "FR",
      admin1: "Bourgogne",
      is_pano: false,
      detections: [],
      scene: [
        {
          clue: "fr-lines",
          confidence: 0.9,
          region: { type: "rect", coords: [0.4, 0.5, 0.5, 1] },
        },
      ],
    },
  ],
};

const clues = {
  schema_version: 1,
  categories: [
    {
      id: "bollard",
      label: "Bollard",
      overlay_colour: "#f59e0b",
      scene: false,
    },
    {
      id: "road-line",
      label: "Road lines",
      overlay_colour: "#facc15",
      scene: true,
    },
  ],
  clues: [
    {
      id: "fr-bollard",
      category: "bollard",
      title: "French bollard",
      visual: { description: "A white post", features: ["white post"] },
      signifies: "France",
      regions: [{ country: "FR", strength: "typical" }],
      status: "draft",
    },
    {
      id: "fr-lines",
      category: "road-line",
      title: "Dashed edge lines",
      visual: { description: "Dashed white lines", features: ["dashes"] },
      signifies: "France",
      regions: [{ country: "FR", strength: "typical" }],
      status: "draft",
    },
  ],
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      if (url.endsWith("clues.json")) {
        return Promise.resolve(Response.json(clues));
      }
      return Promise.resolve(Response.json(shard));
    }),
  );
});

afterEach(() => {
  clearShardCache();
  clearClueCache();
  vi.unstubAllGlobals();
});

async function openImage(id = "500", outlines = "2 outlines") {
  await renderRoute(`/explore/fr?image=${id}`);
  const image = {
    id,
    sequenceId: "seq",
    lat: 47.3,
    lon: 4.2,
    creator: "a",
    photo: null,
  };
  act(() => viewer.props?.onImageChange(image));
  expect(await screen.findByText(outlines)).toBeInTheDocument();
  // The list and filters sit in a panel that starts closed.
  fireEvent.click(screen.getByRole("button", { name: /In view/ }));
}

describe("ExplorePage highlights", () => {
  it("counts the scene clues in view along with the objects", async () => {
    await openImage();
    expect(screen.getByRole("button", { name: /In view \(3\)/ })).toBeVisible();
    expect(screen.getByText("Dashed edge lines")).toBeVisible();
  });

  it("outlines a scene clue whose place in the photo is known", async () => {
    await openImage("501", "1 outlines");
    const id = "scene-fr-lines";
    expect(viewer.props?.detections[0]?.id).toBe(id);
    act(() => viewer.props?.onHover({ detectionId: id, x: 10, y: 10 }));
    expect(screen.getByRole("article")).toHaveTextContent("Dashed edge lines");
    // It stays under Notice here instead of being listed twice.
    expect(screen.getByRole("button", { name: /In view \(1\)/ })).toBeVisible();
    fireEvent.click(screen.getByRole("checkbox", { name: "Road lines" }));
    expect(screen.getByText("0 outlines")).toBeInTheDocument();
  });

  it("shows a card on hover and hides it when the pointer leaves", async () => {
    await openImage();
    act(() => viewer.props?.onHover({ detectionId: "d1", x: 10, y: 10 }));
    expect(screen.getByRole("article")).toHaveTextContent("French bollard");
    act(() => viewer.props?.onHover(null));
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("keeps a clicked card until it is closed or Escape is pressed", async () => {
    await openImage();
    act(() => viewer.props?.onSelect({ detectionId: "d2", x: 10, y: 10 }));
    act(() => viewer.props?.onHover(null));
    expect(screen.getByRole("article")).toHaveTextContent("Unknown bollard");
    fireEvent.click(screen.getByRole("button", { name: "Close card" }));
    expect(screen.queryByRole("article")).not.toBeInTheDocument();

    act(() => viewer.props?.onSelect({ detectionId: "d1", x: 10, y: 10 }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("hides outlines with H and narrows them with the filters", async () => {
    await openImage();
    fireEvent.keyDown(window, { key: "h" });
    expect(screen.getByText("0 outlines")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "h" });
    expect(screen.getByText("2 outlines")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Checked by hand only"));
    expect(screen.getByText("0 outlines")).toBeInTheDocument();
    expect(screen.getByText(/hidden by the filters/)).toBeInTheDocument();
  });

  it("can hide objects without a clue, and remembers that", async () => {
    await openImage();
    fireEvent.click(screen.getByLabelText("Only objects with a clue"));
    expect(screen.getByText("1 outlines")).toBeInTheDocument();
    expect(localStorage.getItem("geographer.clues-only")).toBe("true");
  });

  it("pins a card when an object is picked from the In view list", async () => {
    await openImage();
    fireEvent.click(screen.getByRole("button", { name: /French bollard/ }));
    expect(screen.getByRole("article")).toHaveTextContent("French bollard");
    expect(
      screen.getByRole("button", { name: "Close card" }),
    ).toBeInTheDocument();
  });

  it("folds the list and filters away with I", async () => {
    await openImage();
    const toggle = screen.getByRole("button", { name: /In view/ });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Filters")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "i" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Filters")).not.toBeInTheDocument();
  });

  it("remembers whether the panel was left open", async () => {
    await openImage();
    expect(localStorage.getItem("geographer.in-view-open")).toBe("true");
  });

  it("offers a new spot from the top bar", async () => {
    await openImage();
    expect(
      screen.getByRole("button", { name: /New spot/ }),
    ).toBeInTheDocument();
  });
});
