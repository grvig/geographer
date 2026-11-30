import { useCallback, useRef, useState } from "react";
import type { CardState } from "../components/FloatingCard";
import { placeCard } from "../lib/cardPlacement";
import type { Hover } from "./MapillaryViewer";

// The floating clue card shared by exploring and the test: it follows the
// pointer over an outline, and a click pins it until a click elsewhere.
export function useClueCard() {
  const [card, setCard] = useState<CardState | null>(null);
  // The box the viewer fills, so the card can be kept inside it.
  const viewerBoxRef = useRef<HTMLDivElement>(null);

  const cardAt = useCallback((hit: Hover, pinned: boolean): CardState => {
    const box = viewerBoxRef.current;
    const width = box?.clientWidth ?? 0;
    const height = box?.clientHeight ?? 0;
    const style = placeCard(hit.x, hit.y, width, height);
    return { detectionId: hit.detectionId, style, pinned };
  }, []);

  const handleHover = useCallback(
    (hit: Hover | null) => {
      setCard((current) => {
        if (current?.pinned) {
          return current;
        }
        if (!hit) {
          return null;
        }
        return cardAt(hit, false);
      });
    },
    [cardAt],
  );

  const handleSelect = useCallback(
    (hit: Hover | null) => {
      if (!hit) {
        setCard(null);
        return;
      }
      setCard(cardAt(hit, true));
    },
    [cardAt],
  );

  return { card, setCard, viewerBoxRef, handleHover, handleSelect };
}
