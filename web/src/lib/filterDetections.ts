import type { Detection } from "../data/shardSchema";

export type Filters = {
  hiddenCategories: string[];
  // 0–1, compared with each detection's confidence.
  minConfidence: number;
  verifiedOnly: boolean;
  // Hide objects that don't match any clue.
  cluesOnly: boolean;
};

export const DEFAULT_FILTERS: Filters = {
  hiddenCategories: [],
  minConfidence: 0,
  verifiedOnly: false,
  cluesOnly: false,
};

// What passes the filters, objects with a clue first.
export function filterDetections(detections: Detection[], filters: Filters) {
  const shown = detections.filter((detection) => {
    if (filters.hiddenCategories.includes(detection.category)) {
      return false;
    }
    if (detection.confidence < filters.minConfidence) {
      return false;
    }
    return detection.verified || !filters.verifiedOnly;
  });
  const known = shown.filter((detection) => detection.clue);
  if (filters.cluesOnly) {
    return known;
  }
  return [...known, ...shown.filter((detection) => !detection.clue)];
}
