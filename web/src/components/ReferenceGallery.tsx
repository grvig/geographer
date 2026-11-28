import type { Clue } from "../data/clueSchema";
import { dataRoot } from "../data/loadIndex";
import MapillaryCredit from "./MapillaryCredit";

// Every reference photo of a clue, each with the credit its licence asks for.
export default function ReferenceGallery({ clue }: { clue: Clue }) {
  if (clue.references.length === 0) {
    return <p className="text-stone-400">No reference photo yet.</p>;
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {clue.references.map((reference, index) => (
        <li key={reference.file}>
          <figure className="space-y-1">
            <div className="flex h-40 items-center justify-center rounded bg-stone-900">
              <img
                src={`${dataRoot}/refs/${reference.file}`}
                alt={`${clue.title}, example ${index + 1}`}
                loading="lazy"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <figcaption>
              <MapillaryCredit
                imageId={reference.mapillary_image_id}
                creator={reference.creator}
              />
              <p className="text-xs text-stone-500">{reference.captured_at}</p>
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}
