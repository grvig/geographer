import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { loadCountryList } from "../data/loadIndex";
import { pickCountry } from "../lib/pickCountry";
import { useTitle } from "../lib/useTitle";

// Opening the site drops you straight into a spot, like being placed somewhere.
export default function StartPage() {
  useTitle();
  const navigate = useNavigate();
  const [problem, setProblem] = useState<"none" | "failed" | null>(null);

  useEffect(() => {
    loadCountryList()
      .then((list) => {
        const code = pickCountry(list.countries);
        if (!code) {
          setProblem("none");
          return;
        }
        navigate(`/explore/${code.toLowerCase()}`, { replace: true });
      })
      .catch(() => setProblem("failed"));
  }, [navigate]);

  let message = <p role="status">Finding you a spot…</p>;
  if (problem === "none") {
    message = (
      <p role="alert">
        No country has been analysed yet. Meanwhile, the{" "}
        <Link to="/clues" className="text-accent underline">
          clue library
        </Link>{" "}
        is open.
      </p>
    );
  }
  if (problem === "failed") {
    message = (
      <p role="alert">
        The list of places didn't load. Check your connection and reload.
      </p>
    );
  }
  return (
    <main className="flex h-full items-center justify-center p-6">
      <h1 className="sr-only">Geographer</h1>
      {message}
    </main>
  );
}
