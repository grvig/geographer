import { Link } from "react-router";
import { regionText } from "../lib/regions";
import { sceneClues } from "../lib/sceneClues";
import type { Analysis } from "../viewer/useAnalysis";

// Nothing is shown for a photo without scene clues.
export default function NoticeHere({
  analysis,
}: {
  analysis: Analysis | null;
}) {
  const found = sceneClues(analysis);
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
        {found.map(({ clue, confidence }) => (
          <li key={clue.id}>
            <Link
              to={`/clues/${clue.id}`}
              className="underline hover:text-accent"
            >
              {clue.title}
            </Link>{" "}
            <span className="text-muted">{Math.round(confidence * 100)}%</span>
            <p className="text-muted">
              {clue.regions.map(regionText).join("; ")}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
