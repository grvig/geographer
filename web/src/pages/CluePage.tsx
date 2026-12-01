import { Link, useParams } from "react-router";
import LookalikeComparison from "../components/LookalikeComparison";
import ReferenceGallery from "../components/ReferenceGallery";
import StreetSightings from "../components/StreetSightings";
import { useClueLibrary } from "../data/useClueLibrary";
import { regionText } from "../lib/regions";
import { useTitle } from "../lib/useTitle";

export default function CluePage() {
  const { id = "" } = useParams();
  const { library, failed } = useClueLibrary();
  useTitle(library?.clues.get(id)?.title ?? "Clue");

  if (failed) {
    return (
      <p role="alert" className="m-auto p-6 text-ink">
        The clue library didn't load. Check your connection and reload.
      </p>
    );
  }
  if (!library) {
    return (
      <p role="status" className="m-auto p-6 text-muted">
        Loading the clue…
      </p>
    );
  }
  const clue = library.clues.get(id);
  if (!clue) {
    return (
      <section className="mx-auto flex max-w-3xl flex-col gap-4 px-6 py-16">
        <h1 className="text-3xl font-semibold">Clue not found</h1>
        <p className="text-muted">
          There is no clue called "{id}". It may have been renamed.
        </p>
        <Link to="/clues" className="text-accent underline">
          Browse all clues
        </Link>
      </section>
    );
  }
  const category = library.categories.get(clue.category);

  return (
    <article className="mx-auto w-full max-w-3xl space-y-8 px-6 py-10">
      <header className="space-y-1">
        <p className="text-sm text-muted">{category?.label}</p>
        <h1 className="text-3xl font-semibold">{clue.title}</h1>
        {clue.status === "draft" && (
          <p className="text-sm text-muted">
            Draft: written from a few examples and not yet reviewed.
          </p>
        )}
      </header>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Where it points</h2>
        <ul>
          {clue.regions.map((region) => (
            <li key={`${region.country}-${region.admin1}-${region.area}`}>
              {regionText(region)}
            </li>
          ))}
        </ul>
        <p>{clue.signifies}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">What to look for</h2>
        <p>{clue.visual.description}.</p>
        <ul className="flex flex-wrap gap-2 text-sm">
          {clue.visual.features.map((feature) => (
            <li key={feature} className="rounded-sm bg-surface px-2 py-0.5">
              {feature}
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Examples</h2>
        <ReferenceGallery clue={clue} />
      </section>
      <StreetSightings clueId={clue.id} />
      <LookalikeComparison clue={clue} library={library} />
      {clue.sources.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Learn more</h2>
          <ul>
            {clue.sources.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent underline"
                >
                  {source.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
