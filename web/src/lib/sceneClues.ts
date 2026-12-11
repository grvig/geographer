import type { Analysis } from "../viewer/useAnalysis";

// The most listed for one photo, as the project brief asks for.
const SHOWN = 3;

// The clues in a photo's whole scene rather than in one object, such as the
// colour of the road lines.
export function sceneClues(analysis: Analysis | null) {
  const found = [];
  for (const entry of analysis?.image?.scene ?? []) {
    const clue = analysis?.library?.clues.get(entry.clue);
    if (clue) {
      found.push({ clue, confidence: entry.confidence });
    }
  }
  return found.slice(0, SHOWN);
}
