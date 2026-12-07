import { Link } from "react-router";
import type { ClueLibrary } from "../data/loadClues";
import type { Clue } from "../data/clueSchema";
import type { Detection } from "../data/shardSchema";
import type { Photo } from "../lib/sceneCrop";
import { placeName } from "../lib/places";
import { regionText } from "../lib/regions";
import ClueImages from "./ClueImages";

function percent(confidence: number) {
  return `${Math.round(confidence * 100)}%`;
}

type Alternative = Detection["alternatives"][number];

type Props = {
  detection: Detection;
  library: ClueLibrary;
  // Where the image was taken, for the look-alike warning.
  imagePlace: { country: string; admin1: string | null };
  // The current image, to show this object next to the reference photo.
  photo?: Photo | null;
};

export default function ClueCard({
  detection,
  library,
  imagePlace,
  photo = null,
}: Props) {
  const category = library.categories.get(detection.category);
  const categoryLabel = category?.label ?? detection.category;

  function describe(list: Alternative[]) {
    return list
      .map(
        (alternative) =>
          `${library.clues.get(alternative.clue)!.title} (${percent(alternative.confidence)})`,
      )
      .join(", ");
  }
  let clue: Clue | undefined;
  if (detection.clue) {
    clue = library.clues.get(detection.clue);
  }

  // Alternatives naming clues that exist in this version of the library.
  const alternatives = detection.alternatives.filter((alternative) =>
    library.clues.has(alternative.clue),
  );

  if (!clue) {
    return (
      <article className="space-y-1">
        <h2 className="text-lg font-semibold">
          Unknown {categoryLabel.toLowerCase()}
        </h2>
        <p className="text-sm text-muted">
          It doesn't match any clue in the library closely enough to say where
          it points.
        </p>
        {alternatives.length > 0 && (
          <p className="text-sm text-ink">Closest: {describe(alternatives)}</p>
        )}
      </article>
    );
  }

  // A person's verdict replaces the matcher's score, so no percentage goes with it.
  let certainty = `${percent(detection.confidence)} match`;
  if (detection.verified) {
    certainty = "Checked by hand";
  }
  const lookalikes = clue.lookalikes
    .map((id) => library.clues.get(id))
    .filter((other) => other !== undefined);

  return (
    <article className="space-y-2 text-sm">
      <header>
        <p className="text-xs tracking-wider text-muted uppercase">
          {categoryLabel}
        </p>
        <h2 className="text-lg leading-snug font-semibold">{clue.title}</h2>
        <p className="text-ink">
          {certainty}
          {clue.status === "draft" && " · draft clue"}
        </p>
      </header>
      {detection.consistent === false && (
        <p
          role="note"
          className="border-l-2 border-amber-400 bg-amber-950/60 px-2 py-1.5"
        >
          Looks like {clue.title.toLowerCase()} (from{" "}
          {placeName(clue.regions[0]!)}), but you're in {placeName(imagePlace)}:
          a look-alike!
        </p>
      )}
      <ul>
        {clue.regions.map((region) => (
          <li key={`${region.country}-${region.admin1}-${region.area}`}>
            {regionText(region)}
          </li>
        ))}
      </ul>
      <p>{clue.signifies}</p>
      <p className="text-muted">{clue.visual.features.join(" · ")}</p>
      <ClueImages clue={clue} shape={detection.shape} photo={photo} />
      {alternatives.length > 0 && (
        <p className="text-ink">Could also be: {describe(alternatives)}</p>
      )}
      {lookalikes.length > 0 && (
        <div>
          <p className="text-ink">
            Look-alikes: {lookalikes.map((other) => other.title).join(", ")}
          </p>
          {clue.tell_apart && <p className="text-muted">{clue.tell_apart}</p>}
        </div>
      )}
      {clue.sources.map((source) => (
        <a
          key={source.url}
          href={source.url}
          target="_blank"
          rel="noreferrer"
          className="block text-accent underline"
        >
          Learn more: {source.title}
        </a>
      ))}
      <Link to={`/clues/${clue.id}`} className="block text-accent underline">
        Open the clue page
      </Link>
    </article>
  );
}
