import type { Clue } from "../data/clueSchema";

// Empty strings mean "any". region is a state or province of the country;
// query is free text.
export type ClueFilters = {
  country: string;
  region: string;
  category: string;
  query: string;
};

export const NO_CLUE_FILTERS: ClueFilters = {
  country: "",
  region: "",
  category: "",
  query: "",
};

function searchText(clue: Clue) {
  const parts = [
    clue.title,
    clue.visual.description,
    clue.signifies,
    ...clue.visual.features,
  ];
  return parts.join(" ").toLowerCase();
}

export function filterClues(clues: Clue[], filters: ClueFilters): Clue[] {
  return clues.filter((clue) => {
    if (filters.category && clue.category !== filters.category) {
      return false;
    }
    // Every word typed has to appear somewhere in the clue.
    const words = filters.query.toLowerCase().split(/\s+/).filter(Boolean);
    const text = searchText(clue);
    if (!words.every((word) => text.includes(word))) {
      return false;
    }
    const regions = clue.regions.filter(
      (region) => !filters.country || region.country === filters.country,
    );
    // A clue for the whole country also holds in each of its regions.
    const inRegion = regions.filter(
      (region) =>
        !filters.region || !region.admin1 || region.admin1 === filters.region,
    );
    return inRegion.length > 0;
  });
}

// The states and provinces clues name within a country, for the region picker.
export function regionsOf(clues: Clue[], country: string): string[] {
  const names = clues.flatMap((clue) =>
    clue.regions.flatMap((region) => {
      if (region.country === country && region.admin1) {
        return [region.admin1];
      }
      return [];
    }),
  );
  return [...new Set(names)].sort();
}
