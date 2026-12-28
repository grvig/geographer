import { useEffect, useRef, type CSSProperties } from "react";
import { sceneOutlines } from "../lib/sceneClues";
import type { Photo } from "../lib/sceneCrop";
import type { Analysis } from "../viewer/useAnalysis";
import ClueCard from "./ClueCard";

export type CardState = {
  detectionId: string;
  style: CSSProperties;
  pinned: boolean;
  // The In view button that opened the card, so the keyboard can move into the
  // card and back out. Unset when an outline was clicked.
  opener?: HTMLElement;
};

type Props = {
  card: CardState;
  analysis: Analysis | null;
  photo: Photo | null;
  onClose: () => void;
};

export default function FloatingCard({
  card,
  analysis,
  photo,
  onClose,
}: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const opener = card.opener;
  useEffect(() => {
    if (!opener) {
      return;
    }
    boxRef.current?.focus();
    return () => {
      // Closing removes the card and the focus with it. If the focus has gone
      // elsewhere by then, such as to another item of the list, it stays there.
      if (document.activeElement === document.body) {
        opener.focus();
      }
    };
  }, [opener]);

  if (!analysis?.image || !analysis.library) {
    return null;
  }
  const { image, library } = analysis;
  const outlined = [...image.detections, ...sceneOutlines(analysis)];
  const detection = outlined.find(
    (candidate) => candidate.id === card.detectionId,
  );
  if (!detection) {
    return null;
  }
  // A hovering card ignores the pointer so it can't steal the hover from the
  // outline underneath. A pinned card takes clicks, for its links.
  let pointer = "pointer-events-none";
  if (card.pinned) {
    pointer = "pointer-events-auto";
  }
  return (
    <div
      ref={boxRef}
      role="region"
      aria-label="Clue card"
      tabIndex={-1}
      style={card.style}
      className={`absolute z-30 max-h-[70%] w-80 overflow-y-auto rounded-md border border-line bg-surface/95 p-3 shadow-xl focus:outline-none shadow-black/40 ${pointer}`}
    >
      {card.pinned && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close card"
          className="float-right px-1 text-muted hover:text-ink"
        >
          ✕
        </button>
      )}
      <ClueCard
        detection={detection}
        library={library}
        photo={photo}
        imagePlace={{ country: image.country, admin1: image.admin1 }}
      />
    </div>
  );
}
