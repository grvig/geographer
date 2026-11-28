import type { Region } from "../data/clueSchema";
import { placeName } from "./places";

const STRENGTH_WORDS: Record<Region["strength"], string> = {
  only: "Only in",
  typical: "Typical of",
  "also-seen": "Also seen in",
};

// "Typical of Bengaluru, Karnataka, India".
export function regionText(region: Region) {
  let place = placeName(region);
  if (region.area) {
    place = `${region.area}, ${place}`;
  }
  return `${STRENGTH_WORDS[region.strength]} ${place}`;
}
