import { OutlineTag, PolygonGeometry, RectGeometry } from "mapillary-js";
import type { Detection, Shape } from "../data/shardSchema";

const FALLBACK_COLOUR = "#ffffff";
// The colour of the paint is the clue, so nothing may tint it.
const UNFILLED = "road-line";

export function hexToNumber(hex: string) {
  return Number.parseInt(hex.slice(1), 16);
}

function geometryFor(shape: Shape) {
  if (shape.type === "rect") {
    return new RectGeometry([...shape.coords]);
  }
  const ring = shape.coords.map(([x, y]) => [x, y]);
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  // MapillaryJS only accepts closed polygons.
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ring.push([first[0]!, first[1]!]);
  }
  return new PolygonGeometry(ring);
}

export function toTags(
  detections: Detection[],
  categoryColours: Map<string, string>,
) {
  return detections.map((detection) => {
    const colour = hexToNumber(
      categoryColours.get(detection.category) ?? FALLBACK_COLOUR,
    );
    // An object that points somewhere stands out; the rest stay in the background.
    let look = { lineWidth: 1, lineOpacity: 0.5, fillOpacity: 0.04 };
    if (detection.clue) {
      look = { lineWidth: 3, lineOpacity: 1, fillOpacity: 0.18 };
    }
    if (detection.category === UNFILLED) {
      look.fillOpacity = 0;
    }
    return new OutlineTag(detection.id, geometryFor(detection.shape), {
      lineColor: colour,
      fillColor: colour,
      ...look,
    });
  });
}
