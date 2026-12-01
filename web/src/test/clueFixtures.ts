import { vi } from "vitest";
import type { Clue, CluesFile } from "../data/clueSchema";
import { clearClueCache } from "../data/loadClues";
import { clearSightingsCache, type Sightings } from "../data/loadSightings";

export function testClue(id: string, extra: Partial<Clue> = {}): Clue {
  return {
    id,
    category: "bollard",
    title: `Clue ${id}`,
    visual: { description: "A white post", features: ["white post"] },
    signifies: "Points somewhere.",
    regions: [{ country: "FR", strength: "typical" }],
    lookalikes: [],
    references: [],
    sources: [],
    status: "draft",
    ...extra,
  };
}

export const categories: CluesFile["categories"] = [
  { id: "bollard", label: "Bollard", overlay_colour: "#f59e0b", scene: false },
  {
    id: "kilometre-marker",
    label: "Kilometre marker",
    overlay_colour: "#f472b6",
    scene: false,
  },
];

// Serves the given clues as clues.json, and sightings if given (else a 404).
export function stubClues(clues: Clue[], sightings?: Sightings) {
  clearClueCache();
  clearSightingsCache();
  const file: CluesFile = { schema_version: 1, categories, clues };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("sightings.json")) {
        if (!sightings) {
          return new Response("", { status: 404 });
        }
        return Response.json({ schema_version: 1, clues: sightings });
      }
      return Response.json(file);
    }),
  );
}
