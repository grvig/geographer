import { Link } from "react-router";
import type { Analysis } from "../viewer/useAnalysis";

type Props = {
  // null while the photo's analysis is loading.
  analysis: Analysis | null;
  country: string;
  imageId: string;
};

const LINK = "text-accent underline";

// After a guess: what in this photo could have told you where it was.
export default function RoundReveal({ analysis, country, imageId }: Props) {
  let body = <p className="text-muted">Checking this photo…</p>;
  if (analysis && !analysis.image) {
    body = (
      <p>
        This photo hasn't been analysed yet.{" "}
        <Link
          to={`/explore/${country.toLowerCase()}?image=${imageId}`}
          target="_blank"
          className={LINK}
        >
          Explore this spot
        </Link>
      </p>
    );
  }
  if (analysis?.image && analysis.library) {
    const { clues } = analysis.library;
    const detections = analysis.image.detections;
    const named = detections.flatMap((detection) => {
      const clue = detection.clue && clues.get(detection.clue);
      if (clue) {
        return [{ id: detection.id, clue }];
      }
      return [];
    });
    const unknown = detections.length - named.length;
    // Clues in the whole scene, such as yellow road lines, count too.
    for (const entry of analysis.image.scene) {
      const clue = clues.get(entry.clue);
      if (clue) {
        named.push({ id: `scene-${clue.id}`, clue });
      }
    }
    body = (
      <>
        {named.length === 0 && <p>No clue recognised in this photo.</p>}
        <ul className="space-y-1">
          {named.map(({ id, clue }) => (
            <li key={id}>
              <Link to={`/clues/${clue.id}`} target="_blank" className={LINK}>
                {clue.title}
              </Link>
            </li>
          ))}
        </ul>
        {unknown > 0 && (
          <p className="text-muted">
            {unknown} more outlined, not matched to a clue.
          </p>
        )}
      </>
    );
  }
  return (
    <section
      aria-labelledby="reveal-heading"
      className="space-y-2 rounded-md border border-line bg-paper/95 p-3 text-sm"
    >
      <h2
        id="reveal-heading"
        className="font-sans text-xs font-semibold tracking-wider text-muted uppercase"
      >
        Clues in this photo
      </h2>
      {body}
    </section>
  );
}
