import type { CSSProperties } from "react";

const GAP = 16;
// A card is at most 70% of the viewer tall (see FloatingCard), so starting it
// within this share of the edge, less a small margin, keeps all of it on screen.
const FREE_SHARE = 0.3;
const MARGIN = 8;
// FloatingCard's w-80, in pixels.
const CARD_WIDTH = 320;

// Opens the card towards the larger free area around the pointer, so it stays
// inside the viewer whichever corner the object is in.
export function placeCard(
  x: number,
  y: number,
  width: number,
  height: number,
): CSSProperties {
  const style: CSSProperties = {};
  // Only a phone is too narrow to fit the card beside the pointer.
  const widest = Math.max(width - CARD_WIDTH - MARGIN, MARGIN);
  const furthest = height * FREE_SHARE - MARGIN;
  if (x < width / 2) {
    style.left = Math.min(x + GAP, widest);
  } else {
    style.right = Math.min(width - x + GAP, widest);
  }
  if (y < height / 2) {
    style.top = Math.min(y + GAP, furthest);
  } else {
    style.bottom = Math.min(height - y + GAP, furthest);
  }
  return style;
}
