import { Link } from "react-router";
import { regionText } from "../lib/regions";
import type { Analysis } from "../viewer/useAnalysis";

// The most clues listed, as the project brief asks for.
const SHOWN = 3;

// Clues in the whole scene rather than in one object, such as the colour of
// the road lines. Nothing is shown for a photo without any.
export default function NoticeHere({
  analysis,
}: {
  analysis: Analysis | null;
}) {
  const library = analysis?.library;
  const scene = analysis?.image?.scene ?? [];
  if (!library) {
    return null;
  }
  const found = scene
    .filter((entry) => library.clues.has(entry.clue))
    .slice(0, SHOWN);
  if (found.length === 0) {
    return null;
  }
  return (
    <section aria-labelledby="notice-heading" className="space-y-2">
      <h2
        id="notice-heading"
        className="font-sans text-xs font-semibold tracking-wider text-muted uppercase"
      >
        Notice here
      </h2>
      <ul className="space-y-2 text-sm">
        {found.map((entry) => {
          const clue = library.clues.get(entry.clue)!;
          return (
            <li key={clue.id}>
              <Link
                to={`/clues/${clue.id}`}
                className="underline hover:text-accent"
              >
                {clue.title}
              </Link>{" "}
              <span className="text-muted">
                {Math.round(entry.confidence * 100)}%
              </span>
              <p className="text-muted">
                {clue.regions.map(regionText).join(". ")}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
