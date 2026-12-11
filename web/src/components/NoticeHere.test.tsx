import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { ClueLibrary } from "../data/loadClues";
import type { ShardImage } from "../data/shardSchema";
import type { Analysis } from "../viewer/useAnalysis";
import NoticeHere from "./NoticeHere";

const library: ClueLibrary = {
  clues: new Map([
    [
      "us-yellow",
      {
        id: "us-yellow",
        category: "road-line",
        title: "Yellow centre line",
        visual: { description: "x", features: ["x"] },
        signifies: "The Americas",
        regions: [
          { country: "US", strength: "typical" },
          { country: "BR", strength: "typical" },
        ],
        lookalikes: [],
        references: [],
        sources: [],
        status: "draft",
      },
    ],
  ]),
  categories: new Map(),
};

function show(scene: ShardImage["scene"]) {
  const image: ShardImage = {
    id: "1",
    lat: 0,
    lon: 0,
    country: "US",
    admin1: null,
    is_pano: false,
    detections: [],
    scene,
  };
  const analysis: Analysis = { imageId: "1", image, library, failed: false };
  return render(
    <MemoryRouter>
      <NoticeHere analysis={analysis} />
    </MemoryRouter>,
  );
}

describe("NoticeHere", () => {
  it("names the scene clue, where it points and how sure the match is", () => {
    show([{ clue: "us-yellow", confidence: 0.93, region: null }]);
    expect(screen.getByRole("heading", { name: "Notice here" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Yellow centre line" }),
    ).toHaveAttribute("href", "/clues/us-yellow");
    expect(screen.getByText("93%")).toBeVisible();
    expect(screen.getByText(/Typical of United States/)).toBeVisible();
  });

  it("shows nothing without a known scene clue", () => {
    const { container } = show([
      { clue: "xx-gone", confidence: 0.9, region: null },
    ]);
    expect(container).toBeEmptyDOMElement();
  });
});
