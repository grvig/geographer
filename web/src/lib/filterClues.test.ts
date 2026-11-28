import { describe, expect, it } from "vitest";
import { testClue } from "../test/clueFixtures";
import { filterClues, NO_CLUE_FILTERS } from "./filterClues";

const clues = [
  testClue("fr-bollard"),
  testClue("fr-marker", { category: "kilometre-marker" }),
  testClue("in-milestone", {
    category: "kilometre-marker",
    regions: [{ country: "IN", strength: "typical" }],
  }),
];

function ids(filters: Partial<typeof NO_CLUE_FILTERS>) {
  return filterClues(clues, { ...NO_CLUE_FILTERS, ...filters }).map(
    (clue) => clue.id,
  );
}

describe("filterClues", () => {
  it("keeps everything without filters", () => {
    expect(ids({})).toEqual(["fr-bollard", "fr-marker", "in-milestone"]);
  });

  it("filters by category and by country together", () => {
    expect(ids({ category: "kilometre-marker" })).toEqual([
      "fr-marker",
      "in-milestone",
    ]);
    expect(ids({ country: "IN" })).toEqual(["in-milestone"]);
    expect(ids({ country: "FR", category: "bollard" })).toEqual(["fr-bollard"]);
  });
});
