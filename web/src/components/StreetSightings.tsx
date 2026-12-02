import { useEffect, useState } from "react";
import { Link } from "react-router";
import { loadSightings, type Sightings } from "../data/loadSightings";
import { placeName } from "../lib/places";

// Links from a clue to analysed photos where it was found.
export default function StreetSightings({ clueId }: { clueId: string }) {
  const [sightings, setSightings] = useState<Sightings | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadSightings().then((loaded) => {
      if (!cancelled) {
        setSightings(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!sightings) {
    return null;
  }
  const mine = sightings[clueId];
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-semibold">See it on the street</h2>
      {!mine && (
        <p className="text-muted">Not found in the analysed photos yet.</p>
      )}
      {mine && (
        <>
          <p>
            Found in {mine.count} analysed {mine.count === 1 && "photo"}
            {mine.count !== 1 && "photos"}. Open one to look around it:
          </p>
          <ul className="flex flex-wrap gap-2">
            {mine.examples.map((spot, index) => (
              <li key={spot.image}>
                <Link
                  to={`/explore/${spot.country.toLowerCase()}?image=${spot.image}`}
                  className="block rounded-sm border border-line px-2 py-1 text-sm hover:border-accent"
                >
                  Spot {index + 1}, {placeName({ country: spot.country })}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            to={`/test?clue=${clueId}`}
            className="inline-block text-accent underline"
          >
            Practise spotting it: a test on these places
          </Link>
        </>
      )}
    </section>
  );
}
