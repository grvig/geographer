import type { CSSProperties } from "react";

const GAP = 16;
// A card is at most 70% of the viewer tall (see FloatingCard), so starting it
// within this share of the edge, less a small margin, keeps all of it on screen.
const FREE_SHARE = 0.3;
const MARGIN = 8;

// Opens the card towards the larger free area around the pointer, so it stays
// inside the viewer whichever corner the object is in.
export function placeCard(
  x: number,
  y: number,
  width: number,
  height: number,
): CSSProperties {
  const style: CSSProperties = {};
  const furthest = height * FREE_SHARE - MARGIN;
  if (x < width / 2) {
    style.left = x + GAP;
  } else {
    style.right = width - x + GAP;
  }
  if (y < height / 2) {
    style.top = Math.min(y + GAP, furthest);
  } else {
    style.bottom = Math.min(height - y + GAP, furthest);
  }
  return style;
}
