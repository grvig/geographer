import { describe, expect, it } from "vitest";
import { testClue } from "../test/clueFixtures";
import { filterClues, NO_CLUE_FILTERS, regionsOf } from "./filterClues";

const clues = [
  testClue("fr-bollard", {
    title: "White bollard",
    visual: { description: "A post with a dark band", features: ["reflector"] },
  }),
  testClue("fr-marker", { category: "kilometre-marker" }),
  testClue("in-milestone", {
    category: "kilometre-marker",
    regions: [{ country: "IN", strength: "typical" }],
  }),
  testClue("in-bollard-ka", {
    regions: [{ country: "IN", admin1: "Karnataka", strength: "typical" }],
  }),
];

function ids(filters: Partial<typeof NO_CLUE_FILTERS>) {
  return filterClues(clues, { ...NO_CLUE_FILTERS, ...filters }).map(
    (clue) => clue.id,
  );
}

describe("filterClues", () => {
  it("keeps everything without filters", () => {
    expect(ids({})).toHaveLength(4);
  });

  it("filters by category and by country together", () => {
    expect(ids({ category: "kilometre-marker" })).toEqual([
      "fr-marker",
      "in-milestone",
    ]);
    expect(ids({ country: "IN" })).toEqual(["in-milestone", "in-bollard-ka"]);
    expect(ids({ country: "FR", category: "bollard" })).toEqual(["fr-bollard"]);
  });

  it("keeps country-wide clues when narrowing to a region", () => {
    expect(ids({ country: "IN", region: "Karnataka" })).toEqual([
      "in-milestone",
      "in-bollard-ka",
    ]);
    expect(ids({ country: "IN", region: "Kerala" })).toEqual(["in-milestone"]);
  });

  it("lists the regions clues name in a country", () => {
    expect(regionsOf(clues, "IN")).toEqual(["Karnataka"]);
    expect(regionsOf(clues, "FR")).toEqual([]);
  });

  it("searches titles, descriptions and features for every word", () => {
    expect(ids({ query: "BOLLARD" })).toEqual(["fr-bollard", "in-bollard-ka"]);
    expect(ids({ query: "dark reflector" })).toEqual(["fr-bollard"]);
    expect(ids({ query: "dark nothing" })).toEqual([]);
    expect(ids({ query: "  " })).toHaveLength(4);
  });
});
