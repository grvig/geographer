import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import type { Clue } from "../data/clueSchema";
import type { ShardImage } from "../data/shardSchema";
import RoundReveal from "./RoundReveal";

function clue(id: string, title: string): Clue {
  return {
    id,
    category: "road-line",
    title,
    visual: { description: "x", features: ["x"] },
    signifies: "x",
    regions: [{ country: "US", strength: "typical" }],
    lookalikes: [],
    references: [],
    sources: [],
    status: "draft",
  };
}

describe("RoundReveal", () => {
  it("lists scene clues with the objects' clues", () => {
    const image: ShardImage = {
      id: "1",
      lat: 0,
      lon: 0,
      country: "US",
      admin1: null,
      is_pano: false,
      detections: [],
      scene: [{ clue: "us-line", confidence: 0.95, region: null }],
    };
    const library = {
      clues: new Map([["us-line", clue("us-line", "Yellow centre line")]]),
      categories: new Map(),
    };
    render(
      <MemoryRouter>
        <RoundReveal
          analysis={{ imageId: "1", image, library, failed: false }}
          country="US"
          imageId="1"
        />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: "Yellow centre line" }),
    ).toHaveAttribute("href", "/clues/us-line");
    expect(screen.queryByText(/No clue recognised/)).toBeNull();
  });
});
