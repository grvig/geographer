import { useEffect, useRef, type CSSProperties } from "react";
import type { ClueLibrary } from "../data/loadClues";
import type { ShardImage } from "../data/shardSchema";
import type { Photo } from "../lib/sceneCrop";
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
  image: ShardImage;
  photo: Photo | null;
  library: ClueLibrary;
  onClose: () => void;
};

export default function FloatingCard({
  card,
  image,
  photo,
  library,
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

  const detection = image.detections.find(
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
      className={`absolute z-10 max-h-[70%] w-80 overflow-y-auto rounded-md border border-line bg-surface/95 p-3 shadow-xl focus:outline-none shadow-black/40 ${pointer}`}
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
