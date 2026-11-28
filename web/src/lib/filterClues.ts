import type { Clue } from "../data/clueSchema";

// Empty strings mean "any".
export type ClueFilters = { country: string; category: string };

export const NO_CLUE_FILTERS: ClueFilters = { country: "", category: "" };

export function filterClues(clues: Clue[], filters: ClueFilters): Clue[] {
  return clues.filter((clue) => {
    if (filters.category && clue.category !== filters.category) {
      return false;
    }
    const regions = clue.regions.filter(
      (region) => !filters.country || region.country === filters.country,
    );
    return regions.length > 0;
  });
}
