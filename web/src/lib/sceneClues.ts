import type { Detection } from "../data/shardSchema";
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
      found.push({
        clue,
        confidence: entry.confidence,
        region: entry.region,
      });
    }
  }
  return found.slice(0, SHOWN);
}

// The scene clues whose place in the photo is known, such as the yellow line
// itself, in the form of an object so they get the same outline and card.
export function sceneOutlines(analysis: Analysis | null): Detection[] {
  return sceneClues(analysis).flatMap(({ clue, confidence, region }) => {
    if (!region) {
      return [];
    }
    return [
      {
        id: `scene-${clue.id}`,
        category: clue.category,
        source: "mapillary",
        shape: region,
        clue: clue.id,
        confidence,
        alternatives: [],
        consistent: null,
        verified: false,
      },
    ];
  });
}
