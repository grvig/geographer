import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { Clue } from "../data/clueSchema";
import { dataRoot } from "../data/loadIndex";
import { loadSightings, type Sightings } from "../data/loadSightings";
import { useClueLibrary } from "../data/useClueLibrary";
import {
  filterClues,
  NO_CLUE_FILTERS,
  regionsOf,
  type ClueFilters,
} from "../lib/filterClues";

const FILTER_KEYS = Object.keys(NO_CLUE_FILTERS) as (keyof ClueFilters)[];
import { placeName } from "../lib/places";
import { useTitle } from "../lib/useTitle";

const SELECT = "rounded-sm border border-line bg-surface px-2 py-1";

// seen: how many analysed photos the clue was found in.
function ClueTile({ clue, seen }: { clue: Clue; seen: number }) {
  const reference = clue.references[0];
  const countries = [...new Set(clue.regions.map((region) => region.country))];
  return (
    <li>
      <Link
        to={`/clues/${clue.id}`}
        className="flex gap-3 rounded-sm border border-line p-2 hover:border-accent"
      >
        <div className="flex h-20 w-16 shrink-0 items-center justify-center rounded-sm bg-surface">
          {reference && (
            <img
              src={`${dataRoot}/refs/${reference.file}`}
              alt=""
              loading="lazy"
              className="max-h-full max-w-full object-contain"
            />
          )}
        </div>
        <div>
          <p className="font-semibold">{clue.title}</p>
          <p className="text-sm text-muted">
            {countries.map((country) => placeName({ country })).join(", ")}
          </p>
          {seen > 0 && (
            <p className="text-xs text-muted">Seen in {seen} analysed photos</p>
          )}
        </div>
      </Link>
    </li>
  );
}

export default function LibraryPage() {
  const { library, failed } = useClueLibrary();
  useTitle("Clues");
  const [sightings, setSightings] = useState<Sightings>({});
  useEffect(() => {
    loadSightings().then(setSightings);
  }, []);
  // Filters live in the address, so a filtered list can be shared or bookmarked.
  const [params, setParams] = useSearchParams();
  const filters = { ...NO_CLUE_FILTERS };
  for (const key of FILTER_KEYS) {
    filters[key] = params.get(key) ?? "";
  }
  function setFilters(next: ClueFilters) {
    const kept = FILTER_KEYS.filter((key) => next[key]);
    const pairs = kept.map((key): [string, string] => [key, next[key]]);
    setParams(pairs, { replace: true });
  }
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
        Loading clues…
      </p>
    );
  }
  const all = [...library.clues.values()];
  const countries = [
    ...new Set(all.flatMap((clue) => clue.regions.map((r) => r.country))),
  ].sort();
  const regions = regionsOf(all, filters.country);
  const clues = filterClues(all, filters);
  const groups = [...library.categories.values()]
    .map((category) => ({
      category,
      clues: clues.filter((clue) => clue.category === category.id),
    }))
    .filter((group) => group.clues.length > 0);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-6 py-10">
      <h1 className="text-3xl font-semibold">Clues</h1>
      <div className="flex flex-wrap gap-4 text-sm">
        <label>
          Search{" "}
          <input
            type="search"
            value={filters.query}
            onChange={(event) =>
              setFilters({ ...filters, query: event.target.value })
            }
            placeholder="yellow top, bollard…"
            className={SELECT}
          />
        </label>
        <label>
          Country{" "}
          <select
            value={filters.country}
            onChange={(event) =>
              setFilters({
                ...filters,
                country: event.target.value,
                region: "",
              })
            }
            className={SELECT}
          >
            <option value="">All countries</option>
            {countries.map((code) => (
              <option key={code} value={code}>
                {placeName({ country: code })}
              </option>
            ))}
          </select>
        </label>
        {regions.length > 0 && (
          <label>
            Region{" "}
            <select
              value={filters.region}
              onChange={(event) =>
                setFilters({ ...filters, region: event.target.value })
              }
              className={SELECT}
            >
              <option value="">Whole country</option>
              {regions.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Category{" "}
          <select
            value={filters.category}
            onChange={(event) =>
              setFilters({ ...filters, category: event.target.value })
            }
            className={SELECT}
          >
            <option value="">All categories</option>
            {[...library.categories.values()].map((category) => (
              <option key={category.id} value={category.id}>
                {category.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {groups.length === 0 && (
        <p className="text-muted">No clues match these filters.</p>
      )}
      {groups.map(({ category, clues: inGroup }) => (
        <section key={category.id} className="space-y-3">
          <h2 className="text-lg font-semibold">{category.label}</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {inGroup.map((clue) => (
              <ClueTile
                key={clue.id}
                clue={clue}
                seen={sightings[clue.id]?.count ?? 0}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
