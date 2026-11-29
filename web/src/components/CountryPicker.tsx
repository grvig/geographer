import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { CountryList } from "../data/indexSchema";
import { loadCountryList } from "../data/loadIndex";

type State =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; countries: CountryList["countries"] };

export default function CountryPicker() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    loadCountryList()
      .then((list) => {
        if (!cancelled) {
          // A country without analysed images would only show empty imagery.
          const ready = list.countries.filter(
            (country) => country.analysed_count > 0,
          );
          setState({ status: "ready", countries: ready });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ status: "failed" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") {
    return (
      <p role="status" className="py-3 text-muted">
        Loading countries…
      </p>
    );
  }
  if (state.status === "failed") {
    return (
      <p role="alert" className="py-3">
        The country list didn't load. Check your connection and reload.
      </p>
    );
  }
  if (state.countries.length === 0) {
    return <p className="py-3 text-muted">No country has been analysed yet.</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {state.countries.map((country) => (
        <li
          key={country.code}
          className="flex items-baseline justify-between gap-4 py-3"
        >
          <Link
            to={`/explore/${country.code.toLowerCase()}`}
            className="text-lg font-medium hover:text-accent hover:underline"
          >
            {country.name}
          </Link>
          <span className="text-sm text-muted">
            {country.analysed_count} places analysed
          </span>
        </li>
      ))}
    </ul>
  );
}
