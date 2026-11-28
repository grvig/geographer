import { Link } from "react-router";
import type { Clue } from "../data/clueSchema";
import { dataRoot } from "../data/loadIndex";
import type { ClueLibrary } from "../data/loadClues";
import { regionText } from "../lib/regions";

function Side({ clue, linked }: { clue: Clue; linked: boolean }) {
  const reference = clue.references[0];
  let title = <span>{clue.title}</span>;
  if (linked) {
    title = (
      <Link to={`/clues/${clue.id}`} className="underline hover:text-accent">
        {clue.title}
      </Link>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex h-36 items-center justify-center rounded bg-stone-900">
        {reference && (
          <img
            src={`${dataRoot}/refs/${reference.file}`}
            alt={clue.title}
            loading="lazy"
            className="max-h-full max-w-full object-contain"
          />
        )}
        {!reference && (
          <span className="text-sm text-stone-500">No photo yet</span>
        )}
      </div>
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-stone-400">
        {clue.visual.features.join(" · ")}
      </p>
      <p className="text-sm">{clue.regions.map(regionText).join("; ")}</p>
    </div>
  );
}

// This clue next to each clue it is easily mistaken for.
export default function LookalikeComparison(props: {
  clue: Clue;
  library: ClueLibrary;
}) {
  const { clue, library } = props;
  const others = clue.lookalikes.flatMap((id) => library.clues.get(id) ?? []);
  if (others.length === 0) {
    return null;
  }
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Easily confused with</h2>
      {clue.tell_apart && <p>{clue.tell_apart}</p>}
      {others.map((other) => (
        <div
          key={other.id}
          className="grid grid-cols-2 gap-4 rounded border border-stone-800 p-3"
        >
          <Side clue={clue} linked={false} />
          <Side clue={other} linked={true} />
        </div>
      ))}
    </section>
  );
}
